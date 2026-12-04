import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accumulateSession,
  emptySummary,
  parseAntigravityJsonl,
  parseClaudeJsonl,
  parseCodexJsonl,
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
  ].join("\n");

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
  ].join("\n");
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
  ].join("\n");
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
