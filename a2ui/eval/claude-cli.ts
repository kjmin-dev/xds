// Runs the A2UI evaluation through a local `claude` CLI (`claude -p --output-format json`)
// instead of calling `@anthropic-ai/sdk` directly, so a maintainer signed in to Claude Code can
// measure catalogs without setting `ANTHROPIC_API_KEY`.

import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import type { Usage } from "./grade.ts";

export type CliAnswer = { text: string; stopReason: string | null; model: string; usage: Usage };

export class ClaudeCliError extends Error {
  readonly kind: string;

  constructor(kind: string, message: string) {
    super(message);
    this.name = "ClaudeCliError";
    this.kind = kind;
  }
}

type CliUsage = {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
};

type CliModelUsage = {
  inputTokens?: number;
  outputTokens?: number;
  cacheReadInputTokens?: number;
  cacheCreationInputTokens?: number;
  canonicalModel?: string;
};

type CliEnvelope = {
  type?: string;
  subtype?: string;
  is_error?: boolean;
  result?: unknown;
  stop_reason?: string | null;
  api_error_status?: number | null;
  usage?: CliUsage;
  modelUsage?: Record<string, CliModelUsage>;
};

/**
 * Whether the model the CLI reports matches what was asked: exact name, snapshot prefix
 * (`claude-sonnet-5-5-20261101`), or short alias (`sonnet` → `claude-sonnet-*`).
 */
export function matchesRequestedModel(requested: string, answered: string): boolean {
  if (answered === requested || answered.startsWith(`${requested}-`)) return true;
  if (!requested.includes("-") && answered.startsWith(`claude-${requested}-`)) return true;
  return false;
}

function classifyError(message: string, status: number | null | undefined): string {
  if (/auth|login|credential|api.?key|unauthorized/i.test(message)) return "credentials";
  if (/rate.?limit|429|overloaded/i.test(message)) return "rate-limit";
  if (typeof status === "number") return `api-${status}`;
  return "cli-error";
}

/** Parses `claude -p --output-format json` stdout into a graded answer. */
export function parseClaudeCliOutput(stdout: string, requestedModel: string): CliAnswer {
  const trimmed = stdout.trim();
  if (!trimmed) throw new ClaudeCliError("cli-error", "claude CLI returned empty output");
  let parsed: CliEnvelope;
  try {
    parsed = JSON.parse(trimmed) as CliEnvelope;
  } catch {
    throw new ClaudeCliError(
      "cli-error",
      `claude CLI output is not JSON: ${trimmed.slice(0, 200)}`,
    );
  }
  if (parsed.is_error) {
    const detail =
      typeof parsed.result === "string" && parsed.result.trim()
        ? parsed.result.trim()
        : (parsed.subtype ?? "unknown CLI error");
    throw new ClaudeCliError(classifyError(detail, parsed.api_error_status), detail);
  }
  const modelEntries = Object.entries(parsed.modelUsage ?? {});
  const [modelKey, modelStats] = modelEntries[0] ?? [];
  const resolvedModel = modelStats?.canonicalModel ?? modelKey ?? requestedModel;
  if (!matchesRequestedModel(requestedModel, resolvedModel)) {
    throw new ClaudeCliError("harness", `asked ${requestedModel}, and ${resolvedModel} answered`);
  }
  const usage = parsed.usage;
  const stopReason =
    typeof parsed.stop_reason === "string"
      ? parsed.stop_reason
      : parsed.subtype === "error_max_turns"
        ? "max_tokens"
        : null;
  return {
    text: typeof parsed.result === "string" ? parsed.result : "",
    stopReason,
    model: resolvedModel,
    usage: {
      input: usage?.input_tokens ?? modelStats?.inputTokens ?? 0,
      output: usage?.output_tokens ?? modelStats?.outputTokens ?? 0,
      cacheRead: usage?.cache_read_input_tokens ?? modelStats?.cacheReadInputTokens ?? 0,
      cacheWrite: usage?.cache_creation_input_tokens ?? modelStats?.cacheCreationInputTokens ?? 0,
    },
  };
}

export async function invokeClaudeCli(options: {
  model: string;
  effort: string;
  system: string;
  appendSystem?: string;
  prompt: string;
  ceilingMs: number;
}): Promise<CliAnswer> {
  const args = [
    "-p",
    "--output-format",
    "json",
    "--safe-mode",
    "--no-session-persistence",
    "--tools",
    "",
    "--disable-slash-commands",
    "--strict-mcp-config",
    "--model",
    options.model,
    "--effort",
    options.effort,
    "--system-prompt",
    options.system,
    ...(options.appendSystem ? ["--append-system-prompt", options.appendSystem] : []),
  ];
  return new Promise((resolve, reject) => {
    // Run in tmpdir with --safe-mode so repository CLAUDE.md, hooks, and MCP servers never leak
    // into the evaluation prompt.
    const child = spawn("claude", args, {
      cwd: tmpdir(),
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let killTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      killTimer = setTimeout(() => child.kill("SIGKILL"), 5_000);
    }, options.ceilingMs);

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      reject(new ClaudeCliError("harness", `failed to launch claude CLI: ${error.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      if (timedOut) {
        reject(new ClaudeCliError("timeout", `claude CLI timed out after ${options.ceilingMs}ms`));
        return;
      }
      if (stdout.trim()) {
        try {
          resolve(parseClaudeCliOutput(stdout, options.model));
          return;
        } catch (error) {
          if (code === 0 || error instanceof ClaudeCliError) {
            reject(error);
            return;
          }
        }
      }
      const message = stderr.trim() || `claude CLI exited with status ${code ?? "unknown"}`;
      reject(new ClaudeCliError(classifyError(message, undefined), message));
    });
    child.stdin.end(options.prompt);
  });
}
