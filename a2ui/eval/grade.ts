// How an answer is scored, without a model: three questions, each a program's to answer.
//
//   valid   Does the renderer take it? `xds a2ui validate` finds no error.
//   clean   Does it keep the design system's rules? The same check gives no warning.
//   fits    Is it an answer to what was asked? It has what the task expects of any good answer.
//
// None of these says whether a surface is well designed, which takes a person to say. They say
// whether a catalog's words got a model as far as a surface the app draws, uses as the design
// system asks, and that is of the right kind: what changes when a description or an instruction
// does.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type Expect = {
  /** Components the surface has, every one. */
  uses?: string[];
  /** Groups of components that do the same job: the surface has at least one of each group. */
  anyOf?: string[][];
  /** Components the request gives no reason for. */
  forbid?: string[];
  /** How many different actions the surface can send at least. */
  actions?: number;
};

export type Task = {
  id: string;
  tags: string[];
  request: string;
  /** The recorded case that draws such a surface. */
  reference?: string;
  expect: Expect;
};

export type Finding = {
  severity: "error" | "warning";
  code: string;
  path: string;
  message: string;
};

/** What `xds a2ui validate --json` prints. */
export type Report = { valid: boolean; errors: number; warnings: number; findings: Finding[] };

export type Validate = (messages: unknown[]) => Report;

/** Why an answer was not scored as a surface, or that it was. */
export type Status =
  /** A list of messages, which the three questions were asked of. */
  | "scored"
  /** No JSON list of messages in the answer: the model did not do what it was asked. */
  | "unparseable"
  /** The answer ran into `max_tokens`. It is counted, and not as a wrong answer. */
  | "truncated"
  /** The model declined. It is counted on its own, apart from what it can and cannot draw. */
  | "refusal";

export type Grade = {
  status: Status;
  valid: boolean;
  clean: boolean;
  fits: boolean;
  /** Valid and fitting: a surface the app draws that answers the request. */
  pass: boolean;
  errors: number;
  warnings: number;
  /** The kinds of finding, each once, to see what a catalog gets wrong most. */
  codes: string[];
  /** What the task expected and the surface lacks. */
  missing: string[];
};

/**
 * The messages in a model's answer. It was asked for a JSON list alone; a list inside a code
 * fence, or after a sentence, is still taken, since what is measured is the surface, and counted
 * apart would be an answer a host could not parse.
 */
export function extractMessages(text: string): unknown[] | undefined {
  const candidates = [text.trim()];
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  if (fenced?.[1]) candidates.push(fenced[1].trim());
  const first = text.indexOf("[");
  const last = text.lastIndexOf("]");
  if (first !== -1 && last > first) candidates.push(text.slice(first, last + 1));
  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      // One message alone, or the list under a key.
      if (typeof parsed === "object" && parsed !== null) {
        const inner = (parsed as { messages?: unknown }).messages;
        if (Array.isArray(inner) && inner.length > 0) return inner;
        if ("version" in parsed) return [parsed];
      }
    } catch {
      // The next candidate.
    }
  }
  return undefined;
}

type Component = { component?: unknown };

/** Every component of a stream, wherever a message carries them. */
function componentsOf(messages: readonly unknown[]): Component[] {
  return messages.flatMap((message) => {
    const body = message as {
      createSurface?: { components?: Component[] };
      updateComponents?: { components?: Component[] };
    };
    return [
      ...(body.createSurface?.components ?? []),
      ...(body.updateComponents?.components ?? []),
    ];
  });
}

/** The names of the actions a stream's components can send. */
function actionsOf(value: unknown, found: Set<string>) {
  if (Array.isArray(value)) {
    for (const item of value) actionsOf(item, found);
  } else if (typeof value === "object" && value !== null) {
    const event = (value as { event?: { name?: unknown } }).event;
    if (typeof event?.name === "string") found.add(event.name);
    for (const inner of Object.values(value)) actionsOf(inner, found);
  }
}

/** What a task expects and a stream lacks. Nothing, for a stream that fits. */
export function missingOf(expect: Expect, messages: readonly unknown[]): string[] {
  const components = componentsOf(messages);
  const names = new Set(components.map((component) => String(component.component)));
  const missing: string[] = [];
  for (const name of expect.uses ?? []) {
    if (!names.has(name)) missing.push(`no ${name}`);
  }
  for (const group of expect.anyOf ?? []) {
    if (!group.some((name) => names.has(name))) missing.push(`none of ${group.join(", ")}`);
  }
  for (const name of expect.forbid ?? []) {
    if (names.has(name)) missing.push(`a ${name}, which nothing asked for`);
  }
  if (expect.actions !== undefined) {
    const actions = new Set<string>();
    actionsOf(components, actions);
    if (actions.size < expect.actions) missing.push(`${actions.size} of ${expect.actions} actions`);
  }
  return missing;
}

/**
 * An answer's grade. `stopReason` is the model's: an answer cut off, or declined, is not a
 * surface the questions can be asked of.
 */
export function grade(
  task: Task,
  text: string,
  stopReason: string | null,
  validate: Validate,
): Grade {
  const none = { valid: false, clean: false, fits: false, pass: false, errors: 0, warnings: 0 };
  if (stopReason === "refusal") return { ...none, status: "refusal", codes: [], missing: [] };
  if (stopReason === "max_tokens") return { ...none, status: "truncated", codes: [], missing: [] };
  const messages = extractMessages(text);
  if (!messages) return { ...none, status: "unparseable", codes: [], missing: [] };
  const report = validate(messages);
  const missing = missingOf(task.expect, messages);
  const valid = report.errors === 0;
  return {
    status: "scored",
    valid,
    clean: valid && report.warnings === 0,
    fits: missing.length === 0,
    pass: valid && missing.length === 0,
    errors: report.errors,
    warnings: report.warnings,
    codes: [...new Set(report.findings.map((finding) => finding.code))].toSorted(),
    missing,
  };
}

/**
 * `xds a2ui validate` as a function of a stream: `command` runs the CLI (`["target/debug/xds"]`,
 * or `["cargo", "run", "--quiet", "--package", "xds", "--"]`), and `catalogs` are the files of the
 * catalogs a run gave the model beside the built-in ones.
 */
export function validator(command: readonly string[], catalogs: readonly string[] = []): Validate {
  const [program, ...first] = command;
  if (!program) throw new Error("No command runs xds");
  const directory = mkdtempSync(join(tmpdir(), "xds-a2ui-eval-"));
  process.on("exit", () => rmSync(directory, { recursive: true, force: true }));
  let count = 0;
  return (messages) => {
    const file = join(directory, `${(count += 1)}.json`);
    writeFileSync(file, JSON.stringify(messages));
    const result = spawnSync(
      program,
      [
        ...first,
        "--json",
        "a2ui",
        "validate",
        file,
        ...catalogs.flatMap((path) => ["--catalog", path]),
      ],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    );
    // 0 for a stream that holds and 1 for one that does not; both print the report.
    if (result.error || (result.status !== 0 && result.status !== 1) || !result.stdout.trim())
      throw new Error(
        `${command.join(" ")} a2ui validate failed: ${result.error?.message ?? result.stderr}`,
      );
    return JSON.parse(result.stdout) as Report;
  };
}

// ----------------------------------------------------------------------------- a run's numbers

export type Usage = { input: number; output: number; cacheRead: number; cacheWrite: number };

export type Row = Grade & {
  task: string;
  rep: number;
  /** The model that answered, as the response names it. */
  model: string;
  stopReason: string | null;
  usage: Usage;
  /** From the request to the whole answer, with the SDK's own retries. */
  latencyMs: number;
};

export type Rate = {
  /** How many answers the rate is of, and how many of them it counts. */
  of: number;
  count: number;
  rate: number;
  /** A 95% interval (Wilson's): with two dozen tasks, a few points are not a difference. */
  low: number;
  high: number;
};

export function rate(count: number, of: number): Rate {
  if (of === 0) return { of, count, rate: 0, low: 0, high: 0 };
  const z = 1.96;
  const p = count / of;
  const denominator = 1 + (z * z) / of;
  const center = (p + (z * z) / (2 * of)) / denominator;
  const half = (z * Math.sqrt((p * (1 - p)) / of + (z * z) / (4 * of * of))) / denominator;
  return { of, count, rate: p, low: Math.max(0, center - half), high: Math.min(1, center + half) };
}

export type Summary = {
  /** Answers the questions were asked of: surfaces, and answers with no surface in them. */
  answered: number;
  valid: Rate;
  clean: Rate;
  fits: Rate;
  pass: Rate;
  unparseable: number;
  /** Counted apart: neither is a surface that was right or wrong. */
  truncated: number;
  refusals: number;
  /** Attempts that gave no answer to grade (a timeout, an error of the API, another model). */
  failed: number;
  /** The kinds of finding, with how many answers had each. */
  codes: Record<string, number>;
  /** The whole prompt, cached or not, and the answer, a request: what a catalog costs to use. */
  promptTokens: number;
  outputTokens: number;
  usage: Usage;
  medianLatencyMs: number;
};

const median = (values: readonly number[]) => {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length === 0
    ? 0
    : sorted.length % 2
      ? (sorted[middle] ?? 0)
      : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

export function summarize(rows: readonly Row[], failed: number): Summary {
  // An answer with no surface in it is the model's own failure at what it was asked, and counts
  // against every rate. A truncated answer and a refusal are neither right nor wrong.
  const answered = rows.filter((row) => row.status === "scored" || row.status === "unparseable");
  const count = (test: (row: Row) => boolean) =>
    rate(answered.filter(test).length, answered.length);
  const codes: Record<string, number> = {};
  for (const row of answered) {
    for (const code of row.codes) codes[code] = (codes[code] ?? 0) + 1;
  }
  const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  for (const row of rows) {
    usage.input += row.usage.input;
    usage.output += row.usage.output;
    usage.cacheRead += row.usage.cacheRead;
    usage.cacheWrite += row.usage.cacheWrite;
  }
  const requests = Math.max(1, rows.length);
  return {
    answered: answered.length,
    valid: count((row) => row.valid),
    clean: count((row) => row.clean),
    fits: count((row) => row.fits),
    pass: count((row) => row.pass),
    unparseable: rows.filter((row) => row.status === "unparseable").length,
    truncated: rows.filter((row) => row.status === "truncated").length,
    refusals: rows.filter((row) => row.status === "refusal").length,
    failed,
    codes: Object.fromEntries(Object.entries(codes).toSorted(([a], [b]) => a.localeCompare(b))),
    promptTokens: Math.round((usage.input + usage.cacheRead + usage.cacheWrite) / requests),
    outputTokens: Math.round(usage.output / requests),
    usage,
    medianLatencyMs: Math.round(median(rows.map((row) => row.latencyMs))),
  };
}

/** Dollars per million tokens, by model: what a run's tokens cost. Unknown models have none. */
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  // As published in November 2026. A cache write is 1.25 times the input price.
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
};

/** What a run's tokens cost, from what the API counted, or nothing for a model with no price. */
export function cost(model: string, usage: Usage): number | undefined {
  const price = PRICES[model];
  if (!price) return undefined;
  return (
    (usage.input * price.input +
      usage.cacheWrite * price.input * 1.25 +
      usage.cacheRead * price.cacheRead +
      usage.output * price.output) /
    1_000_000
  );
}

const percent = ({ rate: value, low, high, count, of }: Rate) =>
  `${(value * 100).toFixed(0)}% (${count}/${of}, ${(low * 100).toFixed(0)}–${(high * 100).toFixed(0)})`;

/** A run's numbers as a person reads them. */
export function describe(label: string, summary: Summary, dollars: number | undefined): string {
  const apart = [
    summary.unparseable && `${summary.unparseable} with no surface in the answer`,
    summary.truncated && `${summary.truncated} truncated`,
    summary.refusals && `${summary.refusals} refused`,
    summary.failed && `${summary.failed} failed to run`,
  ].filter(Boolean);
  const codes = Object.entries(summary.codes)
    .map(([code, count]) => `${code} ${count}`)
    .join(", ");
  return [
    `${label}: ${summary.answered} answers`,
    `  valid   ${percent(summary.valid)}   the renderer takes the stream`,
    `  clean   ${percent(summary.clean)}   and it breaks none of the design system's rules`,
    `  fits    ${percent(summary.fits)}   it has what the request asks for`,
    `  pass    ${percent(summary.pass)}   valid and fitting`,
    ...(apart.length > 0 ? [`  apart   ${apart.join(", ")}`] : []),
    ...(codes ? [`  found   ${codes}`] : []),
    `  tokens  ${summary.promptTokens} in the prompt, ${summary.outputTokens} in the answer, a request`,
    `  time    ${summary.medianLatencyMs} ms, the median`,
    ...(dollars === undefined ? [] : [`  cost    $${dollars.toFixed(2)}`]),
  ].join("\n");
}

/**
 * Two runs side by side: each rate's change, and whether the intervals leave room for it to be
 * nothing, with the tasks whose grade changed, which is where to read the answers.
 */
export function compare(
  before: { label: string; rows: readonly Row[]; summary: Summary },
  after: { label: string; rows: readonly Row[]; summary: Summary },
): string {
  const lines = [`${before.label} → ${after.label}`];
  for (const key of ["valid", "clean", "fits", "pass"] as const) {
    const a = before.summary[key];
    const b = after.summary[key];
    const apart = a.high < b.low || b.high < a.low;
    const change = (b.rate - a.rate) * 100;
    lines.push(
      `  ${key.padEnd(6)} ${(a.rate * 100).toFixed(0)}% → ${(b.rate * 100).toFixed(0)}% (${change >= 0 ? "+" : ""}${change.toFixed(0)})  ${apart ? "the intervals do not meet" : "within the intervals: not a difference these runs show"}`,
    );
  }
  const tokens = after.summary.promptTokens - before.summary.promptTokens;
  lines.push(
    `  prompt ${before.summary.promptTokens} → ${after.summary.promptTokens} tokens (${tokens >= 0 ? "+" : ""}${tokens})`,
  );
  const passes = (rows: readonly Row[]) => {
    const byTask = new Map<string, { pass: number; of: number }>();
    for (const row of rows) {
      const entry = byTask.get(row.task) ?? { pass: 0, of: 0 };
      entry.of += 1;
      if (row.pass) entry.pass += 1;
      byTask.set(row.task, entry);
    }
    return byTask;
  };
  const a = passes(before.rows);
  const b = passes(after.rows);
  for (const [task, was] of a) {
    const is = b.get(task);
    if (is && is.pass / is.of !== was.pass / was.of)
      lines.push(`  ${task}: ${was.pass}/${was.of} → ${is.pass}/${is.of}`);
  }
  return lines.join("\n");
}
