// Audits local coding-agent session logs (Claude Code, Antigravity CLI, Codex) for this
// repository and reports prompt-cache hit rates and miss root causes so regressions in prefix
// stability, TTL expirations, or oversized tool outputs are visible in numbers.
//
//   node tools/repo/src/cache-audit.ts [--days <n>] [--project <path>] [--json]

import { closeSync, existsSync, openSync, readdirSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";

export type TurnSample = {
  model: string;
  cacheRead: number;
  uncached: number;
  timestampMs?: number;
  compacted?: boolean;
};

export type MissCategory =
  | "coldStart"
  | "normalAppend"
  | "compaction"
  | "modelSwitch"
  | "ttlExpiry"
  | "inTtlPrefixBreak";

export type CategoryTotal = {
  turns: number;
  tokens: number;
};

export type CacheSummary = {
  sessions: number;
  turns: number;
  totalInput: number;
  cacheRead: number;
  uncached: number;
  hitRate: number;
  breakdown: Record<MissCategory, CategoryTotal>;
};

export function emptySummary(): CacheSummary {
  return {
    sessions: 0,
    turns: 0,
    totalInput: 0,
    cacheRead: 0,
    uncached: 0,
    hitRate: 0,
    breakdown: {
      coldStart: { turns: 0, tokens: 0 },
      normalAppend: { turns: 0, tokens: 0 },
      compaction: { turns: 0, tokens: 0 },
      modelSwitch: { turns: 0, tokens: 0 },
      ttlExpiry: { turns: 0, tokens: 0 },
      inTtlPrefixBreak: { turns: 0, tokens: 0 },
    },
  };
}

/** Classifies each turn's uncached tokens into root causes and merges into `target`. */
export function accumulateSession(
  target: CacheSummary,
  turns: readonly TurnSample[],
  ttlSeconds: number,
  sinceMs?: number,
): void {
  const filtered =
    sinceMs === undefined
      ? turns
      : turns.filter((turn) => turn.timestampMs === undefined || turn.timestampMs >= sinceMs);
  if (filtered.length === 0) return;

  target.sessions += 1;
  for (const [index, turn] of filtered.entries()) {
    const total = turn.cacheRead + turn.uncached;
    target.turns += 1;
    target.totalInput += total;
    target.cacheRead += turn.cacheRead;
    target.uncached += turn.uncached;

    let category: MissCategory;
    const prev = index > 0 ? filtered[index - 1] : undefined;
    if (!prev) {
      category = "coldStart";
    } else {
      const prevTotal = prev.cacheRead + prev.uncached;
      const dtSeconds =
        turn.timestampMs !== undefined && prev.timestampMs !== undefined
          ? (turn.timestampMs - prev.timestampMs) / 1000
          : 0;
      const prefixKept =
        turn.cacheRead >= prevTotal - 2_000 ||
        (prevTotal > 0 && turn.cacheRead / prevTotal >= 0.95);

      if (prefixKept) {
        category = "normalAppend";
      } else if (turn.compacted || (prevTotal > 30_000 && total < prevTotal * 0.75)) {
        category = "compaction";
      } else if (turn.model !== prev.model) {
        category = "modelSwitch";
      } else if (dtSeconds >= ttlSeconds) {
        category = "ttlExpiry";
      } else {
        category = "inTtlPrefixBreak";
      }
    }

    target.breakdown[category].turns += 1;
    target.breakdown[category].tokens += turn.uncached;
  }

  target.hitRate = target.totalInput > 0 ? (target.cacheRead / target.totalInput) * 100 : 0;
}

function parseIsoMs(raw: unknown): number | undefined {
  if (typeof raw !== "string" || !raw) return undefined;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function asNonNegativeInt(raw: unknown): number {
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : 0;
}

/** A log's lines. Not any `Iterable<string>`, which a string is too, one character at a time. */
type Lines = readonly string[] | Generator<string>;

/** Parses one Claude Code session JSONL file, deduplicating streaming chunks by message/request ID. */
export function parseClaudeJsonl(lines: Lines): TurnSample[] {
  type DedupEntry = TurnSample & { output: number };
  const byKey = new Map<string, DedupEntry>();
  const order: string[] = [];
  let sawCompact = false;

  let index = -1;
  for (const line of lines) {
    index += 1;
    if (!line) continue;
    if (line.includes('"compact"') && line.includes('"system"')) {
      sawCompact = true;
    }
    if (!line.includes('"usage"')) continue;
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(line) as Record<string, unknown>;
    } catch {
      continue;
    }
    const message = parsed.message as Record<string, unknown> | undefined;
    if (!message || typeof message !== "object") continue;
    const usage = message.usage as Record<string, unknown> | undefined;
    if (!usage || typeof usage !== "object") continue;
    const model = typeof message.model === "string" ? message.model : "unknown";
    if (model === "<synthetic>") continue;

    const id =
      (typeof message.id === "string" && message.id) ||
      (typeof parsed.requestId === "string" && parsed.requestId) ||
      `line_${index}`;
    const cacheRead = asNonNegativeInt(usage.cache_read_input_tokens);
    const cacheCreation = asNonNegativeInt(usage.cache_creation_input_tokens);
    const uncachedInput = asNonNegativeInt(usage.input_tokens);
    const output = asNonNegativeInt(usage.output_tokens);
    const entry: DedupEntry = {
      model,
      cacheRead,
      uncached: cacheCreation + uncachedInput,
      timestampMs: parseIsoMs(parsed.timestamp),
      compacted: sawCompact,
      output,
    };

    const existing = byKey.get(id);
    if (!existing) {
      order.push(id);
      byKey.set(id, entry);
      sawCompact = false;
    } else if (
      entry.output > existing.output ||
      (entry.output === existing.output &&
        entry.cacheRead + entry.uncached >= existing.cacheRead + existing.uncached)
    ) {
      byKey.set(id, { ...entry, compacted: existing.compacted || entry.compacted });
    }
  }

  const turns: TurnSample[] = [];
  for (const key of order) {
    const entry = byKey.get(key);
    if (!entry) continue;
    const { output: _output, ...turn } = entry;
    turns.push(turn);
  }
  return turns;
}

/** Parses an Antigravity CLI `transcript.jsonl` file (`input_tokens` is uncached input). */
export function parseAntigravityJsonl(lines: Lines): TurnSample[] {
  const turns: TurnSample[] = [];
  for (const line of lines) {
    if (!line.includes('"input_tokens"')) continue;
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(line) as Record<string, unknown>;
    } catch {
      continue;
    }
    if (parsed.type !== "PLANNER_RESPONSE" || typeof parsed.input_tokens !== "number") continue;
    turns.push({
      model: typeof parsed.model === "string" ? parsed.model : "unknown",
      cacheRead: asNonNegativeInt(parsed.cache_read_tokens),
      uncached: asNonNegativeInt(parsed.input_tokens),
      timestampMs: parseIsoMs(parsed.created_at),
    });
  }
  return turns;
}

/** Parses a Codex rollout JSONL file (`cached_input_tokens` is a subset of `input_tokens`). */
export function parseCodexJsonl(lines: Lines): TurnSample[] {
  const turns: TurnSample[] = [];
  let prevTotalKey = "";
  let currentModel = "unknown";

  for (const line of lines) {
    if (!line) continue;
    if (line.includes('"session_meta"') || line.includes('"turn_context"')) {
      try {
        const parsed = JSON.parse(line) as { payload?: { model?: string } };
        if (typeof parsed.payload?.model === "string") currentModel = parsed.payload.model;
      } catch {
        // Ignore malformed metadata lines.
      }
      continue;
    }
    if (!line.includes('"token_count"')) continue;
    let parsed: {
      timestamp?: string;
      payload?: {
        info?: {
          total_token_usage?: {
            input_tokens?: number;
            cached_input_tokens?: number;
            output_tokens?: number;
          };
          last_token_usage?: { input_tokens?: number; cached_input_tokens?: number };
        };
      };
    };
    try {
      parsed = JSON.parse(line) as typeof parsed;
    } catch {
      continue;
    }
    const info = parsed.payload?.info;
    const total = info?.total_token_usage;
    const last = info?.last_token_usage;
    if (!total || !last) continue;
    const totalKey = `${total.input_tokens ?? 0}:${total.cached_input_tokens ?? 0}:${total.output_tokens ?? 0}`;
    if (totalKey === prevTotalKey) continue;
    prevTotalKey = totalKey;

    const totalIn = asNonNegativeInt(last.input_tokens);
    const cached = Math.min(totalIn, asNonNegativeInt(last.cached_input_tokens));
    turns.push({
      model: currentModel,
      cacheRead: cached,
      uncached: Math.max(0, totalIn - cached),
      timestampMs: parseIsoMs(parsed.timestamp),
    });
  }
  return turns;
}

/**
 * The lines of a file, one at a time. The log of a long session is larger than the longest string
 * Node can hold (512 MiB), so a file is never read whole.
 */
export function* readLines(file: string, chunkBytes = 1 << 20): Generator<string> {
  const descriptor = openSync(file, "r");
  try {
    const chunk = Buffer.allocUnsafe(chunkBytes);
    // The start of a line whose end is in a later chunk. Kept as bytes, since a chunk may end
    // inside a character.
    let started: Buffer[] = [];
    for (;;) {
      const size = readSync(descriptor, chunk, 0, chunkBytes, null);
      if (size === 0) break;
      const read = chunk.subarray(0, size);
      let from = 0;
      for (let end = read.indexOf(10); end !== -1; end = read.indexOf(10, from)) {
        const rest = read.subarray(from, end);
        yield (started.length === 0 ? rest : Buffer.concat([...started, rest])).toString("utf8");
        started = [];
        from = end + 1;
      }
      if (from < size) started.push(Buffer.from(read.subarray(from)));
    }
    if (started.length > 0) yield Buffer.concat(started).toString("utf8");
  } finally {
    closeSync(descriptor);
  }
}

/** Whether `text` is in the first line of a file, which is all that is read of it. */
function firstLineHas(file: string, text: string): boolean {
  for (const line of readLines(file)) return line.includes(text);
  return false;
}

/** Whether `text` is in the first `length` characters of a file, which is all that is read of it. */
function startHas(file: string, text: string, length: number): boolean {
  const descriptor = openSync(file, "r");
  try {
    // UTF-8 takes at most three bytes for each of a string's characters.
    const start = Buffer.allocUnsafe(length * 3);
    const size = readSync(descriptor, start, 0, start.length, 0);
    return start.toString("utf8", 0, size).slice(0, length).includes(text);
  } finally {
    closeSync(descriptor);
  }
}

function walkFiles(dir: string, suffix: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, suffix));
    } else if (entry.isFile() && entry.name.endsWith(suffix)) {
      results.push(full);
    }
  }
  return results;
}

function encodeClaudeProjectPath(projectPath: string): string {
  return projectPath.replaceAll("/", "-");
}

/** Audits the logs under `home` that belong to the project at `projectPath`. */
export function auditLocalLogs(projectPath: string, sinceMs?: number, home = homedir()) {
  const claudeMain = emptySummary();
  const claudeSub = emptySummary();
  const antigravity = emptySummary();
  const codex = emptySummary();

  // 1. Claude Code: ~/.claude/projects/<encoded-project-path>/**/*.jsonl
  const claudeDir = join(home, ".claude/projects", encodeClaudeProjectPath(projectPath));
  for (const file of walkFiles(claudeDir, ".jsonl")) {
    if (sinceMs !== undefined && statSync(file).mtimeMs < sinceMs) continue;
    const isSub = file.includes("/subagents/");
    const turns = parseClaudeJsonl(readLines(file));
    accumulateSession(isSub ? claudeSub : claudeMain, turns, isSub ? 300 : 3_600, sinceMs);
  }

  // 2. Antigravity CLI: ~/.gemini/antigravity-cli/brain/*/.system_generated/logs/transcript.jsonl
  const agBrain = join(home, ".gemini/antigravity-cli/brain");
  if (existsSync(agBrain)) {
    const currentConv = process.env.ANTIGRAVITY_CONVERSATION_ID;
    for (const entry of readdirSync(agBrain, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === currentConv) continue;
      const transcript = join(agBrain, entry.name, ".system_generated/logs/transcript.jsonl");
      if (!existsSync(transcript)) continue;
      if (sinceMs !== undefined && statSync(transcript).mtimeMs < sinceMs) continue;
      if (!startHas(transcript, projectPath, 64_000)) continue;
      const turns = parseAntigravityJsonl(readLines(transcript));
      accumulateSession(antigravity, turns, 300, sinceMs);
    }
  }

  // 3. Codex: ~/.codex/sessions/**/*.jsonl whose session_meta cwd matches projectPath
  const codexSessions = join(home, ".codex/sessions");
  for (const file of walkFiles(codexSessions, ".jsonl")) {
    if (sinceMs !== undefined && statSync(file).mtimeMs < sinceMs) continue;
    // Most of these are of other projects, and may be hundreds of megabytes each.
    if (!firstLineHas(file, projectPath)) continue;
    const turns = parseCodexJsonl(readLines(file));
    accumulateSession(codex, turns, 300, sinceMs);
  }

  return {
    project: projectPath,
    since: sinceMs ? new Date(sinceMs).toISOString() : null,
    harnesses: {
      claudeMain,
      claudeSub,
      antigravity,
      codex,
    },
  };
}

function fmtMillions(tokens: number): string {
  return tokens >= 1_000_000
    ? `${(tokens / 1_000_000).toFixed(2)}M`
    : `${(tokens / 1_000).toFixed(1)}k`;
}

function printSummary(label: string, summary: CacheSummary) {
  if (summary.turns === 0) {
    console.log(`${label}: no matching sessions`);
    return;
  }
  console.log(
    `${label}: sessions=${summary.sessions}, turns=${summary.turns}, input=${fmtMillions(summary.totalInput)}, cacheRead=${fmtMillions(summary.cacheRead)}, uncached=${fmtMillions(summary.uncached)}, hit=${summary.hitRate.toFixed(2)}%`,
  );
  const parts = (Object.entries(summary.breakdown) as [MissCategory, CategoryTotal][])
    .filter(([, value]) => value.tokens > 0)
    .map(([name, value]) => {
      const share =
        summary.uncached > 0 ? ((value.tokens / summary.uncached) * 100).toFixed(1) : "0.0";
      return `${name}=${fmtMillions(value.tokens)} (${share}%, ${value.turns}t)`;
    });
  if (parts.length > 0) console.log(`  misses: ${parts.join(", ")}`);
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      days: { type: "string" },
      project: { type: "string" },
      json: { type: "boolean", default: false },
    },
  });
  const root = resolve(values.project ?? join(import.meta.dirname, "../../.."));
  let sinceMs: number | undefined;
  if (values.days !== undefined) {
    const days = Number.parseFloat(values.days);
    if (!Number.isFinite(days) || days <= 0) {
      console.error(`--days must be a positive number, got "${values.days}"`);
      process.exit(2);
    }
    sinceMs = Date.now() - days * 86_400_000;
  }

  const report = auditLocalLogs(root, sinceMs);
  if (values.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(
      `Prompt-cache audit for ${basename(root)} (${root})${values.days ? ` [last ${values.days}d]` : ""}`,
    );
    printSummary("Claude Code (main)      ", report.harnesses.claudeMain);
    printSummary("Claude Code (subagents) ", report.harnesses.claudeSub);
    printSummary("Antigravity CLI         ", report.harnesses.antigravity);
    printSummary("Codex                   ", report.harnesses.codex);
  }
}
