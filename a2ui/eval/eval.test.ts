// The evaluation's own parts, checked without a model and without the CLI: what a prompt holds,
// how an answer is read and scored, and what a run's numbers say. The runs that hold the whole of
// it together, the oracle's and the empty answer's, need the CLI and are `mise run a2ui:eval`'s.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, test } from "node:test";
import { readCases } from "../cases.ts";
import { ClaudeCliError, matchesRequestedModel, parseClaudeCliOutput } from "./claude-cli.ts";
import {
  compare,
  cost,
  extractMessages,
  grade,
  missingOf,
  rate,
  type Report,
  type Row,
  summarize,
  type Task,
} from "./grade.ts";
import { type Example, examplesText, instructions, pickExamples } from "./prompt.ts";

const root = join(import.meta.dirname, "../..");
const read = async <T>(path: string) => JSON.parse(await readFile(join(root, path), "utf8")) as T;

const surface = (components: Record<string, unknown>[]) => [
  { version: "1.0", createSurface: { surfaceId: "s", catalogId: "xds" } },
  { version: "1.0", updateComponents: { surfaceId: "s", components } },
];
const holds: Report = { valid: true, errors: 0, warnings: 0, findings: [] };
const finding = (severity: "error" | "warning", code: string) => ({
  severity,
  code,
  path: "/1",
  message: "…",
});

describe("tasks", () => {
  test("each is a request with something to expect, and its reference is a recorded case", async () => {
    const { tasks } = await read<{ tasks: Task[] }>("a2ui/eval/tasks.json");
    const cases = new Map((await readCases(root)).map((entry) => [entry.name, entry]));
    const catalogs = await Promise.all(
      ["catalog", "pointer", "touch"].map((name) =>
        read<{ components: Record<string, unknown> }>(`a2ui/generated/v1/${name}.json`),
      ),
    );
    const basic = await read<{ components: Record<string, unknown> }>(
      "a2ui/vendor/a2ui/v1_0/basic_catalog.json",
    );
    const known = new Set([...catalogs, basic].flatMap((doc) => Object.keys(doc.components)));
    assert.ok(tasks.length >= 20);
    assert.equal(new Set(tasks.map((task) => task.id)).size, tasks.length, "IDs differ");
    for (const task of tasks) {
      assert.ok(task.request.length > 30, task.id);
      const named = [
        ...(task.expect.uses ?? []),
        ...(task.expect.anyOf ?? []).flat(),
        ...(task.expect.forbid ?? []),
      ];
      assert.ok(named.length > 0, `${task.id} expects something`);
      for (const name of named) assert.ok(known.has(name), `${task.id}: ${name} is no component`);
      if (task.reference === undefined) continue;
      const reference = cases.get(task.reference);
      assert.ok(reference, `${task.id}: there is no case ${task.reference}`);
      // The recorded stream is an answer to its task, or the oracle run would not be one.
      assert.deepEqual(missingOf(task.expect, reference.messages), [], task.id);
    }
    // Requests that each name something to draw reward drawing more. Some ask for less.
    assert.ok(tasks.some((task) => task.expect.forbid?.length));
  });
});

describe("the prompt", () => {
  const main = { catalogId: "https://app.example.com/catalog.json", components: { Text: {} } };
  const basic = { catalogId: "https://a2ui.org/basic.json", components: { Column: {} } };
  const examples: Example[] = ["a", "b", "c"].map((name) => ({
    name,
    title: name.toUpperCase(),
    description: `Shows ${name}.`,
    components: ["Text"],
    messages: [{ version: "1.0", createSurface: { surfaceId: name } }],
  }));

  test("holds each catalog whole, and names the one a surface is created with", () => {
    const text = instructions(main, [basic]);
    assert.ok(text.includes(JSON.stringify(main)) && text.includes(JSON.stringify(basic)));
    assert.match(text, /"catalogId": "https:\/\/app\.example\.com\/catalog\.json"/);
    // The same catalogs give the same text, which is what the cache keys on.
    assert.equal(instructions(main, [basic]), text);
  });

  test("gives examples in their order, and never the answer to the task itself", () => {
    assert.deepEqual(
      pickExamples(examples, 2, "a").map((example) => example.name),
      ["b", "c"],
    );
    assert.deepEqual(
      pickExamples(examples, 2, undefined).map((example) => example.name),
      ["a", "b"],
    );
    assert.deepEqual(pickExamples(examples, 0, "a"), []);
    assert.equal(examplesText([]), "");
    const text = examplesText(pickExamples(examples, 1, "a"));
    assert.ok(text.includes('"surfaceId":"b"') && !text.includes('"surfaceId":"a"'));
  });
});

describe("an answer", () => {
  const messages = surface([{ id: "root", component: "Text", text: "Hello" }]);
  const json = JSON.stringify(messages);

  test("is the JSON list in it, alone, fenced, after a sentence or under a key", () => {
    assert.deepEqual(extractMessages(json), messages);
    assert.deepEqual(extractMessages(`\`\`\`json\n${json}\n\`\`\``), messages);
    assert.deepEqual(extractMessages(`Here is the surface:\n${json}\nDone.`), messages);
    assert.deepEqual(extractMessages(JSON.stringify({ messages })), messages);
    assert.deepEqual(extractMessages(JSON.stringify(messages[0])), [messages[0]]);
    for (const none of ["", "I cannot draw that.", "[]", "{", '{"a": 1}', "[1, 2"]) {
      assert.equal(extractMessages(none), undefined, none);
    }
  });

  test("fits a task when it has what the task expects, and nothing it forbids", () => {
    const drawn = surface([
      { id: "root", component: "Card", children: ["go", "stop"] },
      { id: "go", component: "Button", label: "Go", onPress: { event: { name: "go" } } },
      { id: "stop", component: "Link", label: "Stop", onPress: { event: { name: "stop" } } },
    ]);
    assert.deepEqual(
      missingOf({ uses: ["Card"], anyOf: [["Button", "Chip"]], actions: 2 }, drawn),
      [],
    );
    assert.deepEqual(
      missingOf(
        { uses: ["Table"], anyOf: [["Dialog", "Drawer"]], forbid: ["Link"], actions: 3 },
        drawn,
      ),
      ["no Table", "none of Dialog, Drawer", "a Link, which nothing asked for", "2 of 3 actions"],
    );
    // Components a surface is created with count as those it is updated with do.
    assert.deepEqual(
      missingOf({ uses: ["Text"] }, [
        { createSurface: { surfaceId: "s", components: [{ id: "root", component: "Text" }] } },
      ]),
      [],
    );
  });

  test("is graded by what the check finds and what the task expects", () => {
    const task: Task = { id: "t", tags: [], request: "…", expect: { uses: ["Text"] } };
    const graded = (report: Report, text = json, stop: string | null = "end_turn") =>
      grade(task, text, stop, () => report);
    assert.deepEqual(graded(holds), {
      status: "scored",
      valid: true,
      clean: true,
      fits: true,
      pass: true,
      errors: 0,
      warnings: 0,
      codes: [],
      missing: [],
    });
    const warned = graded({ ...holds, warnings: 2, findings: [finding("warning", "rule")] });
    assert.deepEqual(
      [warned.valid, warned.clean, warned.pass, warned.codes],
      [true, false, true, ["rule"]],
    );
    const wrong = graded({
      valid: false,
      errors: 2,
      warnings: 0,
      findings: [finding("error", "schema"), finding("error", "schema"), finding("error", "cycle")],
    });
    assert.deepEqual(
      [wrong.valid, wrong.clean, wrong.pass, wrong.codes],
      [false, false, false, ["cycle", "schema"]],
    );
    const other = grade({ ...task, expect: { uses: ["Table"] } }, json, "end_turn", () => holds);
    assert.deepEqual(
      [other.valid, other.fits, other.pass, other.missing],
      [true, false, false, ["no Table"]],
    );
  });

  test("with no surface in it, cut off or declined is told from a wrong surface, unchecked", () => {
    const task: Task = { id: "t", tags: [], request: "…", expect: { uses: ["Text"] } };
    const never = () => {
      throw new Error("nothing to check");
    };
    assert.equal(grade(task, "I cannot.", "end_turn", never).status, "unparseable");
    assert.equal(grade(task, json.slice(0, 40), "max_tokens", never).status, "truncated");
    assert.equal(grade(task, "", "refusal", never).status, "refusal");
    assert.equal(grade(task, "", "refusal", never).pass, false);
  });
});

describe("a run's numbers", () => {
  const row = (task: string, over: Partial<Row>): Row => ({
    task,
    rep: 0,
    model: "m",
    stopReason: "end_turn",
    status: "scored",
    valid: true,
    clean: true,
    fits: true,
    pass: true,
    errors: 0,
    warnings: 0,
    codes: [],
    missing: [],
    usage: { input: 100, output: 50, cacheRead: 900, cacheWrite: 0 },
    latencyMs: 1000,
    ...over,
  });
  const failing = { valid: false, clean: false, fits: false, pass: false };

  test("count an answer with no surface as wrong, and a cut or a refusal apart", () => {
    const summary = summarize(
      [
        row("a", {}),
        row("b", { clean: false, warnings: 1, codes: ["rule"] }),
        row("c", { ...failing, codes: ["schema", "rule"], latencyMs: 3000 }),
        row("d", { ...failing, status: "unparseable" }),
        row("e", { ...failing, status: "truncated" }),
        row("f", { ...failing, status: "refusal" }),
      ],
      2,
    );
    assert.equal(summary.answered, 4);
    assert.deepEqual([summary.valid.count, summary.valid.of], [2, 4]);
    assert.equal(summary.clean.count, 1);
    assert.deepEqual(
      [summary.unparseable, summary.truncated, summary.refusals, summary.failed],
      [1, 1, 1, 2],
    );
    assert.deepEqual(summary.codes, { rule: 2, schema: 1 });
    // The whole prompt, cached or not, a request.
    assert.equal(summary.promptTokens, 1000);
    assert.equal(summary.outputTokens, 50);
    assert.equal(summary.medianLatencyMs, 1000);
  });

  test("give a rate an interval that few answers leave wide", () => {
    const few = rate(3, 4);
    assert.equal(few.rate, 0.75);
    assert.ok(few.low < 0.35 && few.high > 0.95, JSON.stringify(few));
    const many = rate(300, 400);
    assert.ok(many.low > 0.7 && many.high < 0.8, JSON.stringify(many));
    assert.deepEqual(rate(0, 0), { of: 0, count: 0, rate: 0, low: 0, high: 0 });
    assert.equal(rate(4, 4).high, 1);
  });

  test("price the tokens the API counted, for a model with a price", () => {
    const usage = {
      input: 1_000_000,
      output: 1_000_000,
      cacheRead: 1_000_000,
      cacheWrite: 1_000_000,
    };
    assert.equal(cost("claude-opus-5-5", usage), 4 + 20 + 0.2 + 5);
    assert.equal(cost("some-other-model", usage), undefined);
  });

  test("set two runs side by side, with the tasks that changed", () => {
    const before = [row("a", {}), row("b", failing), row("c", {})];
    const after = [row("a", {}), row("b", {}), row("c", failing)];
    const text = compare(
      { label: "before", rows: before, summary: summarize(before, 0) },
      { label: "after", rows: after, summary: summarize(after, 0) },
    );
    assert.match(text, /before → after/);
    assert.match(text, /pass {3}67% → 67% \(\+0\) {2}within the intervals/);
    assert.match(text, /b: 0\/1 → 1\/1/);
    assert.match(text, /c: 1\/1 → 0\/1/);
    assert.doesNotMatch(text, /\n {2}a:/);
  });
});

describe("claude-cli output", () => {
  test("extracts text, resolved model, stop reason, and token usage", () => {
    const stdout = JSON.stringify({
      type: "result",
      subtype: "success",
      is_error: false,
      result: '[{"version":"1.0"}]',
      stop_reason: "end_turn",
      usage: {
        input_tokens: 12,
        output_tokens: 34,
        cache_read_input_tokens: 560,
        cache_creation_input_tokens: 78,
      },
      modelUsage: {
        "claude-sonnet-5-5": {
          canonicalModel: "claude-sonnet-5-5",
          inputTokens: 12,
          outputTokens: 34,
          cacheReadInputTokens: 560,
          cacheCreationInputTokens: 78,
        },
      },
    });
    assert.deepEqual(parseClaudeCliOutput(stdout, "sonnet"), {
      text: '[{"version":"1.0"}]',
      stopReason: "end_turn",
      model: "claude-sonnet-5-5",
      usage: { input: 12, output: 34, cacheRead: 560, cacheWrite: 78 },
    });
    assert.equal(matchesRequestedModel("sonnet", "claude-sonnet-5-5"), true);
    assert.equal(matchesRequestedModel("claude-sonnet-5-5", "claude-sonnet-5-5-20261101"), true);
    assert.equal(matchesRequestedModel("opus", "claude-sonnet-5-5"), false);
  });

  test("refuses silent model fallback, CLI errors, and malformed output", () => {
    const wrongModel = JSON.stringify({
      is_error: false,
      result: "[]",
      stop_reason: "end_turn",
      modelUsage: { "claude-haiku-4-5": { canonicalModel: "claude-haiku-4-5" } },
    });
    assert.throws(
      () => parseClaudeCliOutput(wrongModel, "sonnet"),
      (error: unknown) => error instanceof ClaudeCliError && error.kind === "harness",
    );
    const authError = JSON.stringify({
      is_error: true,
      result: "Not logged in: authentication required",
      api_error_status: 401,
    });
    assert.throws(
      () => parseClaudeCliOutput(authError, "sonnet"),
      (error: unknown) => error instanceof ClaudeCliError && error.kind === "credentials",
    );
    const rateLimited = JSON.stringify({
      is_error: true,
      result: "Rate limit exceeded (429)",
      api_error_status: 429,
    });
    assert.throws(
      () => parseClaudeCliOutput(rateLimited, "sonnet"),
      (error: unknown) => error instanceof ClaudeCliError && error.kind === "rate-limit",
    );
    assert.throws(
      () => parseClaudeCliOutput("not json", "sonnet"),
      (error: unknown) => error instanceof ClaudeCliError && error.kind === "cli-error",
    );
  });

  test("preserves truncation and refusal stop reasons", () => {
    const truncated = JSON.stringify({
      is_error: false,
      result: "[{",
      stop_reason: "max_tokens",
      modelUsage: { "claude-sonnet-5-5": {} },
    });
    assert.equal(parseClaudeCliOutput(truncated, "sonnet").stopReason, "max_tokens");
    const refused = JSON.stringify({
      is_error: false,
      result: "",
      stop_reason: "refusal",
      modelUsage: { "claude-sonnet-5-5": {} },
    });
    assert.equal(parseClaudeCliOutput(refused, "sonnet").stopReason, "refusal");
  });
});
