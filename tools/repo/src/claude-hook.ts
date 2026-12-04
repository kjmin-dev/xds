// Claude Code PreToolUse hook that enforces prompt-cache and context-hygiene guardrails:
//   1. Blocks unpaginated full reads of huge contract, token, changelog, or lock files.
//   2. Blocks long blocking shell polling loops (`until`/`while ... sleep`, `sleep >= 60s`)
//      that push subagent turns past the 5-minute prompt-cache TTL, and unfiltered `cat` of huge files.
//   3. Warns (non-blocking) when editing prompt-prefix files (`AGENTS.md`, `.claude/rules/*`, etc.)
//      so agents batch rule edits at the end of a session instead of invalidating the prefix mid-run.
//
// Set XDS_DISABLE_HOOKS=1 to bypass all checks.

import { isAbsolute, join, relative, sep } from "node:path";

export type HookInput = {
  hook_event_name?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  cwd?: string;
};

export type HookDecision =
  | { action: "allow" }
  | { action: "deny"; reason: string }
  | { action: "advise"; additionalContext: string };

const MAX_PAGINATED_READ_LINES = 250;

type LargeFileRule = {
  match: (relPath: string) => boolean;
  hint: string;
};

const LARGE_FILE_RULES: readonly LargeFileRule[] = [
  {
    match: (rel) => rel === "design/components.json",
    hint: "Use `mise run xds -- components --json` or `mise run xds -- components <Name> --json` (or pass Read `offset` + `limit` <= 250).",
  },
  {
    match: (rel) => /^design\/tokens\/color\.(light|dark)(\.contrast)?\.json$/.test(rel),
    hint: "Use `mise run xds -- tokens <query> --json` (or pass Read `offset` + `limit` <= 250).",
  },
  {
    match: (rel) =>
      rel.startsWith("packages/tokens/src/generated/") ||
      rel === "crates/acme-tokens/src/generated.rs" ||
      rel === "kotlin/ui/src/commonMain/kotlin/acme/tokens/Tokens.kt" ||
      rel === "flutter/ui/lib/src/tokens/tokens.g.dart",
    hint: "Inspect tokens with `mise run xds -- tokens <query> --json` or read the source JSON in `design/tokens/` (or pass Read `offset` + `limit` <= 250).",
  },
  {
    match: (rel) =>
      rel === "pnpm-lock.yaml" ||
      rel === "Cargo.lock" ||
      rel === "CHANGELOG.md" ||
      rel === "mise.lock",
    hint: "Search with `rg`/`Grep` or pass Read `offset` + `limit` <= 250 instead of loading the entire file into context.",
  },
];

const PREFIX_FILE_PATTERNS = [
  /^AGENTS\.md$/,
  /^CLAUDE\.md$/,
  /^\.claude\/rules\/.+\.md$/,
  /^\.claude\/settings\.json$/,
] as const;

const HUGE_CAT_TARGET =
  /(?:^|[;&|]\s*)cat\s+(?:-[A-Za-z]+\s+)*["']?(?:\.\/)?(design\/components\.json|pnpm-lock\.yaml|Cargo\.lock|CHANGELOG\.md|design\/tokens\/color\.(?:light|dark)(?:\.contrast)?\.json)["']?(?:\s|$)/;

const NARROWING_PIPE = /\|\s*(?:head|tail|grep|rg|jq|wc|sed|awk|cut|node|python3?)\b/;

/** Normalizes a tool file path into a repo-relative POSIX path, or `undefined` if outside `root`. */
export function toRepoRelative(filePath: string, root: string): string | undefined {
  const abs = isAbsolute(filePath) ? filePath : join(root, filePath);
  const rel = relative(root, abs).split(sep).join("/");
  if (!rel || rel === ".." || rel.startsWith("../") || isAbsolute(rel)) return undefined;
  return rel;
}

/** Evaluates a `Read` tool invocation for unpaginated full reads of huge repository files. */
export function evaluateRead(toolInput: Record<string, unknown>, root: string): HookDecision {
  const filePath = toolInput.file_path;
  if (typeof filePath !== "string" || !filePath) return { action: "allow" };

  const rel = toRepoRelative(filePath, root);
  if (!rel) return { action: "allow" };

  const rule = LARGE_FILE_RULES.find((entry) => entry.match(rel));
  if (!rule) return { action: "allow" };

  const limit = toolInput.limit;
  if (typeof limit === "number" && limit > 0 && limit <= MAX_PAGINATED_READ_LINES) {
    return { action: "allow" };
  }

  return {
    action: "deny",
    reason: `Blocked unpaginated full read of ${rel} to prevent context bloat and prompt-cache pressure. ${rule.hint}`,
  };
}

/** Detects blocking shell polling loops or long sleeps that push turns past the 5-minute TTL. */
function isBlockingPollCommand(command: string): boolean {
  if (/\buntil\b[\s\S]*\bdo\b/.test(command)) return true;
  if (/\bwhile\b[\s\S]*\bsleep\b/.test(command)) return true;

  const sleepMatches = command.matchAll(/\bsleep\s+(\d+(?:\.\d+)?)([smhd])?\b/g);
  for (const match of sleepMatches) {
    const amount = Number.parseFloat(match[1] ?? "0");
    const unit = match[2] ?? "s";
    const seconds =
      unit === "m"
        ? amount * 60
        : unit === "h"
          ? amount * 3600
          : unit === "d"
            ? amount * 86400
            : amount;
    if (seconds >= 60) return true;
  }
  return false;
}

/** Evaluates a `Bash` tool invocation for TTL-breaking polling loops or unfiltered huge-file dumps. */
export function evaluateBash(toolInput: Record<string, unknown>): HookDecision {
  const command = toolInput.command;
  if (typeof command !== "string" || !command) return { action: "allow" };

  if (isBlockingPollCommand(command)) {
    return {
      action: "deny",
      reason:
        "Blocked long shell polling loop (`until`/`while ... sleep` or `sleep >= 60s`): holding a turn past the 5-minute prompt-cache TTL invalidates the cached prefix. Run long checks in the background or use `mise run check:affected -- --quiet --budget 240`.",
    };
  }

  const catMatch = HUGE_CAT_TARGET.exec(command);
  if (catMatch?.[1] && !NARROWING_PIPE.test(command)) {
    return {
      action: "deny",
      reason: `Blocked unfiltered \`cat ${catMatch[1]}\` to prevent dumping a huge file into context. Use \`mise run xds -- components/tokens\` or pipe through a filter (\`rg\`, \`jq\`, \`head\`, \`tail\`).`,
    };
  }

  return { action: "allow" };
}

/** Advises (without blocking) when editing files that live in the cached prompt prefix. */
export function evaluatePrefixEdit(toolInput: Record<string, unknown>, root: string): HookDecision {
  const filePath = toolInput.file_path;
  if (typeof filePath !== "string" || !filePath) return { action: "allow" };

  const rel = toRepoRelative(filePath, root);
  const isMemoryFile = /(?:^|\/)MEMORY\.md$/.test(filePath);
  const isPrefixFile =
    isMemoryFile || (rel !== undefined && PREFIX_FILE_PATTERNS.some((re) => re.test(rel)));
  if (!isPrefixFile) return { action: "allow" };

  const target = rel ?? filePath;
  return {
    action: "advise",
    additionalContext: `Editing prompt-prefix file (${target}) mid-session can invalidate cached context on subsequent turns. Batch rule/memory edits at the end of the session whenever possible.`,
  };
}

/** Evaluates any Claude Code `PreToolUse` payload against the repository's cache guardrails. */
export function evaluatePreToolUse(
  input: HookInput,
  root: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): HookDecision {
  if (env.XDS_DISABLE_HOOKS === "1") return { action: "allow" };
  const toolInput = input.tool_input ?? {};
  switch (input.tool_name) {
    case "Read":
      return evaluateRead(toolInput, root);
    case "Bash":
      return evaluateBash(toolInput);
    case "Edit":
    case "Write":
    case "MultiEdit":
      return evaluatePrefixEdit(toolInput, root);
    default:
      return { action: "allow" };
  }
}

/** Formats a `HookDecision` into Claude Code's `hookSpecificOutput` JSON envelope (or `undefined` for allow). */
export function formatHookOutput(decision: HookDecision): Record<string, unknown> | undefined {
  if (decision.action === "allow") return undefined;
  if (decision.action === "deny") {
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: decision.reason,
      },
    };
  }
  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      additionalContext: decision.additionalContext,
    },
  };
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer));
  }
  return Buffer.concat(chunks).toString("utf8");
}

if (import.meta.main) {
  const raw = (await readStdin()).trim();
  if (raw) {
    const input = JSON.parse(raw) as HookInput;
    const root = join(import.meta.dirname, "../../..");
    const decision = evaluatePreToolUse(input, root);
    const payload = formatHookOutput(decision);
    if (payload) console.log(JSON.stringify(payload));
  }
}
