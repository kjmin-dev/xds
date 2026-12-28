import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  accumulateSession,
  auditLocalLogs,
  emptySummary,
  parseAntigravityJsonl,
  parseClaudeJsonl,
  parseCodexJsonl,
  readLines,
  type TurnSample,
} from "./cache-audit.ts";

test("parseClaudeJsonl deduplicates streaming chunks and skips synthetic messages", () => {
  const lines = [
    JSON.stringify({
      timestamp: "2026-12-04T10:00:00Z",
      requestId: "req_1",
      message: {
        id: "msg_1",
        model: "claude-opus-5-5",
        usage: {
          input_tokens: 10,
          cache_creation_input_tokens: 20_000,
          cache_read_input_tokens: 0,
          output_tokens: 5,
        },
      },
    }),
    JSON.stringify({
      timestamp: "2026-12-04T10:00:02Z",
      requestId: "req_1",
      message: {
        id: "msg_1",
        model: "claude-opus-5-5",
        usage: {
          input_tokens: 10,
          cache_creation_input_tokens: 20_000,
          cache_read_input_tokens: 0,
          output_tokens: 120,
        },
      },
    }),
    JSON.stringify({
      timestamp: "2026-12-04T10:00:05Z",
      message: {
        id: "msg_syn",
        model: "<synthetic>",
        usage: {
          input_tokens: 999,
          cache_creation_input_tokens: 0,
          cache_read_input_tokens: 0,
          output_tokens: 1,
        },
      },
    }),
    JSON.stringify({
      timestamp: "2026-12-04T10:00:20Z",
      requestId: "req_2",
      message: {
        id: "msg_2",
        model: "claude-opus-5-5",
        usage: {
          input_tokens: 5,
          cache_creation_input_tokens: 2_000,
          cache_read_input_tokens: 20_010,
          output_tokens: 80,
        },
      },
    }),
  ];

  const turns = parseClaudeJsonl(lines);
  assert.equal(turns.length, 2);
  assert.equal(turns[0]?.uncached, 20_010);
  assert.equal(turns[1]?.cacheRead, 20_010);
  assert.equal(turns[1]?.uncached, 2_005);
});

test("parseAntigravityJsonl and parseCodexJsonl normalize cached vs uncached tokens", () => {
  const ag = [
    JSON.stringify({
      type: "PLANNER_RESPONSE",
      model: "gemini-4-neon-high",
      input_tokens: 25_000,
      cache_read_tokens: 0,
      created_at: "2026-12-04T10:00:00Z",
    }),
    JSON.stringify({
      type: "PLANNER_RESPONSE",
      model: "gemini-4-neon-high",
      input_tokens: 3_000,
      cache_read_tokens: 25_000,
      created_at: "2026-12-04T10:00:15Z",
    }),
  ];
  const agTurns = parseAntigravityJsonl(ag);
  assert.equal(agTurns.length, 2);
  assert.equal(agTurns[1]?.cacheRead, 25_000);
  assert.equal(agTurns[1]?.uncached, 3_000);

  const codex = [
    JSON.stringify({ type: "session_meta", payload: { model: "gpt-6.2-sol" } }),
    JSON.stringify({
      timestamp: "2026-12-04T10:00:00Z",
      payload: {
        type: "token_count",
        info: {
          total_token_usage: {
            input_tokens: 40_000,
            cached_input_tokens: 36_000,
            output_tokens: 100,
          },
          last_token_usage: { input_tokens: 40_000, cached_input_tokens: 36_000 },
        },
      },
    }),
    // Duplicate snapshot should be skipped.
    JSON.stringify({
      timestamp: "2026-12-04T10:00:01Z",
      payload: {
        type: "token_count",
        info: {
          total_token_usage: {
            input_tokens: 40_000,
            cached_input_tokens: 36_000,
            output_tokens: 100,
          },
          last_token_usage: { input_tokens: 40_000, cached_input_tokens: 36_000 },
        },
      },
    }),
  ];
  const codexTurns = parseCodexJsonl(codex);
  assert.equal(codexTurns.length, 1);
  assert.equal(codexTurns[0]?.cacheRead, 36_000);
  assert.equal(codexTurns[0]?.uncached, 4_000);
});

test("accumulateSession classifies cold start, normal append, TTL expiry, model switch, compaction, and in-TTL breaks", () => {
  const t0 = Date.parse("2026-12-04T10:00:00Z");
  const turns: TurnSample[] = [
    { model: "m1", cacheRead: 0, uncached: 30_000, timestampMs: t0 },
    { model: "m1", cacheRead: 30_000, uncached: 4_000, timestampMs: t0 + 15_000 },
    // TTL expiry (>= 300s)
    { model: "m1", cacheRead: 0, uncached: 35_000, timestampMs: t0 + 400_000 },
    // Model switch
    { model: "m2", cacheRead: 0, uncached: 36_000, timestampMs: t0 + 420_000 },
    // In-TTL prefix break (same model, < 300s, context did not shrink)
    { model: "m2", cacheRead: 2_000, uncached: 35_000, timestampMs: t0 + 440_000 },
    // Compaction (context shrank sharply)
    { model: "m2", cacheRead: 0, uncached: 12_000, timestampMs: t0 + 455_000 },
  ];

  const summary = emptySummary();
  accumulateSession(summary, turns, 300);
  assert.equal(summary.sessions, 1);
  assert.equal(summary.turns, 6);
  assert.equal(summary.breakdown.coldStart.tokens, 30_000);
  assert.equal(summary.breakdown.normalAppend.tokens, 4_000);
  assert.equal(summary.breakdown.ttlExpiry.tokens, 35_000);
  assert.equal(summary.breakdown.modelSwitch.tokens, 36_000);
  assert.equal(summary.breakdown.inTtlPrefixBreak.tokens, 35_000);
  assert.equal(summary.breakdown.compaction.tokens, 12_000);
});

/** Runs `check` with a directory of its own, which is gone afterwards. */
function withDirectory(check: (directory: string) => void) {
  const directory = mkdtempSync(join(tmpdir(), "acme-cache-audit-"));
  try {
    check(directory);
  } finally {
    rmSync(directory, { recursive: true });
  }
}

test("readLines gives the lines of a file, wherever its chunks end", () => {
  withDirectory((directory) => {
    const file = join(directory, "log.jsonl");
    for (const text of [
      "",
      "\n",
      "one",
      "one\ntwo",
      "one\r\n\n\ntwo\n",
      `${"long ".repeat(20)}\nshort\n`,
      "말문이 트이다\n🦀🦀🦀\né",
    ]) {
      writeFileSync(file, text);
      // The end of the last line starts no line of its own.
      const lines = text.replace(/\n$/, "").split("\n");
      for (const chunkBytes of [1, 2, 3, 5, 7, 64, 1 << 20]) {
        assert.deepEqual(
          [...readLines(file, chunkBytes)],
          text === "" ? [] : lines,
          `${JSON.stringify(text)} by ${chunkBytes}`,
        );
      }
    }
  });
});

test("auditLocalLogs counts the project's sessions, and reads no more than the start of another's", () => {
  withDirectory((home) => {
    const project = "/work/xds";
    const write = (path: string, lines: unknown[]) => {
      const file = join(home, path);
      mkdirSync(join(file, ".."), { recursive: true });
      writeFileSync(file, lines.map((line) => `${JSON.stringify(line)}\n`).join(""));
      return file;
    };
    const usage = { input_tokens: 10, cache_read_input_tokens: 90, output_tokens: 1 };
    const turn = { message: { id: "msg_1", model: "m1", usage } };
    write(".claude/projects/-work-xds/a.jsonl", [turn]);
    write(".claude/projects/-work-xds/a/subagents/b.jsonl", [turn]);
    const logs = ".system_generated/logs/transcript.jsonl";
    const response = { type: "PLANNER_RESPONSE", input_tokens: 20, cache_read_tokens: 80 };
    write(`.gemini/antigravity-cli/brain/ours/${logs}`, [{ cwd: project }, response]);
    write(`.gemini/antigravity-cli/brain/theirs/${logs}`, [{ cwd: "/work/other" }, response]);
    const last = { input_tokens: 100, cached_input_tokens: 70 };
    const count = {
      payload: { type: "token_count", info: { total_token_usage: last, last_token_usage: last } },
    };
    const meta = (cwd: string) => ({ type: "session_meta", payload: { cwd, model: "m2" } });
    write(".codex/sessions/2026/ours.jsonl", [meta(project), count]);
    const theirs = write(".codex/sessions/2026/theirs.jsonl", [meta("/work/other"), count]);
    // More than a string can hold. It is a hole in the file, so it takes no room on the disk.
    truncateSync(theirs, 2 ** 29 + 2 ** 20);

    const { claudeMain, claudeSub, antigravity, codex } = auditLocalLogs(
      project,
      undefined,
      home,
    ).harnesses;
    assert.deepEqual(
      [claudeMain, claudeSub, antigravity, codex].map(
        ({ sessions, turns, cacheRead, uncached }) => [sessions, turns, cacheRead, uncached],
      ),
      [
        [1, 1, 90, 10],
        [1, 1, 90, 10],
        [1, 1, 80, 20],
        [1, 1, 70, 30],
      ],
    );
  });
});
