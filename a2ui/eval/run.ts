// Measures a catalog by asking a model for surfaces with it, and scoring what comes back
// (grade.ts): how often the renderer would take the answer, how often it keeps the design
// system's rules, how often it is an answer to what was asked, and what the catalog costs in a
// prompt. It is how a change to a catalog's descriptions or instructions is shown to help, or
// not to hurt, before it is published.
//
//   node a2ui/eval/run.ts                                  the two runs that call no model
//   node a2ui/eval/run.ts --model <id> [--label <name>]    a run, into a2ui/eval/runs/<name>
//   node a2ui/eval/run.ts compare <before> <after>         two runs, side by side
//
// With nothing asked, it scores each task's recorded case in a model's place, which must all be
// valid, and then an empty answer, which must not pass: the tasks and the check are known to hold
// before a run that costs money. A model is called only when one is named.
//
//   --oracle           Score each task's recorded case in the model's place. No model is called:
//                      a run that is not 100% valid is a fault of the tasks or of the check.
//   --null             Score an empty answer for each task. No model is called: nothing passes.
//   --replay <name>    Score the answers of an earlier run again, after a change to the check.
//   --model <id>       The model asked, such as claude-opus-5-5 (or an alias like sonnet with claude-cli)
//   --provider <name>  How the model is reached: anthropic (default, ANTHROPIC_API_KEY) or claude-cli
//   --effort <level>   Its effort [medium]
//   --reps <n>         Answers to each task [1]. One is a point with no interval around it.
//   --examples <n>     Example streams in the prompt [0], never the task's own
//   --only <names>     A narrowed core catalog (`xds a2ui catalog --only`), and the tasks it can do
//   --tasks <ids>      Some of the tasks
//   --xds <command>    What runs the CLI [target/debug/xds, or cargo run]
//   --concurrency <n>  Requests at once [4]
//
// A run that calls a model spends money on the account whose credentials it finds
// (ANTHROPIC_API_KEY, or `ant auth login`): about 24 requests a rep, each with the catalogs in its
// prompt, which are cached after the first. The scheduled checks never run it.
//
// What is written, a run: `results.jsonl` (an answer a line, with its grade and the tokens the
// API counted), `errors.jsonl` (attempts with no answer to grade: these are the rig's failures,
// and no row of the results), `answers/<task>-<rep>.txt` (what the model wrote), and
// `summary.json`.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { ClaudeCliError, invokeClaudeCli } from "./claude-cli.ts";
import {
  compare,
  cost,
  describe,
  grade,
  type Row,
  type Summary,
  summarize,
  type Task,
  type Usage,
  validator,
} from "./grade.ts";
import {
  type CatalogDocument,
  type Example,
  examplesText,
  instructions,
  pickExamples,
} from "./prompt.ts";

const root = resolve(import.meta.dirname, "../..");
const runs = join(import.meta.dirname, "runs");

/** An answer is a few thousand tokens. The room above it is for the model's thinking. */
const MAX_TOKENS = 32_000;
/** Past this an attempt is given up, whatever the stream is still doing. */
const CEILING_MS = 6 * 60_000;

const readJson = async <T>(path: string) => JSON.parse(await readFile(path, "utf8")) as T;
const readLines = async <T>(path: string): Promise<T[]> =>
  existsSync(path)
    ? (await readFile(path, "utf8"))
        .split("\n")
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line) as T)
    : [];

type Answer = { text: string; stopReason: string | null; model: string; usage: Usage };

/** What gives a task's answer: a model, a recorded case, nothing, or an earlier run. */
type Source = (task: Task, rep: number) => Promise<Answer>;

const NO_USAGE: Usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

async function modelSource(
  model: string,
  effort: "low" | "medium" | "high" | "xhigh" | "max",
  system: string,
  examples: readonly Example[],
  exampleCount: number,
): Promise<Source> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  // Credentials come from the environment, as for any use of the SDK.
  const client = new Anthropic();
  return async (task) => {
    const shown = examplesText(pickExamples(examples, exampleCount, task.reference));
    const ceiling = new AbortController();
    const timer = setTimeout(() => ceiling.abort(), CEILING_MS);
    try {
      // Streamed, so that a long answer does not run into a timeout of the connection.
      //
      // No `fallbacks`: an answer another model gave in this one's place would be scored as this
      // one's. A request this model declines is counted as a refusal instead.
      const message = await client.messages
        .stream(
          {
            model,
            max_tokens: MAX_TOKENS,
            output_config: { effort },
            // The catalogs are the same for every task, and most of the prompt: cached, a run pays
            // for them once. The examples come after, since they change with the task.
            system: [
              { type: "text", text: system, cache_control: { type: "ephemeral" } },
              ...(shown ? [{ type: "text" as const, text: shown }] : []),
            ],
            messages: [{ role: "user", content: task.request }],
          },
          { signal: ceiling.signal },
        )
        .finalMessage();
      // A score is the model's that was asked, or it measures nothing. An alias answers as the
      // snapshot it names.
      if (message.model !== model && !message.model.startsWith(`${model}-`))
        throw new Error(`asked ${model}, and ${message.model} answered`);
      return {
        text: message.content
          .filter((block) => block.type === "text")
          .map((block) => block.text)
          .join(""),
        stopReason: message.stop_reason,
        model: message.model,
        usage: {
          input: message.usage.input_tokens,
          output: message.usage.output_tokens,
          cacheRead: message.usage.cache_read_input_tokens ?? 0,
          cacheWrite: message.usage.cache_creation_input_tokens ?? 0,
        },
      };
    } finally {
      clearTimeout(timer);
    }
  };
}

/** Why an attempt gave no answer, for `errors.jsonl`: the rig's failure, by kind. */
async function failureOf(error: unknown): Promise<{ kind: string; message: string }> {
  if (error instanceof ClaudeCliError) return { kind: error.kind, message: error.message };
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof Anthropic.APIUserAbortError) return { kind: "timeout", message };
  if (error instanceof Anthropic.RateLimitError) return { kind: "rate-limit", message };
  if (error instanceof Anthropic.AuthenticationError) return { kind: "credentials", message };
  if (error instanceof Anthropic.APIConnectionError) return { kind: "connection", message };
  if (error instanceof Anthropic.APIError) return { kind: `api-${error.status}`, message };
  return { kind: "harness", message };
}

/** The CLI, as built here: the binary when there is one, since `cargo run` starts slowly. */
function xdsCommand(given: string | undefined): string[] {
  if (given) return given.split(" ").filter(Boolean);
  const built = join(root, "target/debug/xds");
  return existsSync(built) ? [built] : ["cargo", "run", "--quiet", "--package", "xds", "--"];
}

function xdsJson<T>(command: readonly string[], args: readonly string[]): T {
  const [program, ...first] = command;
  if (!program) throw new Error("No command runs xds");
  const result = spawnSync(program, [...first, "--json", ...args], {
    encoding: "utf8",
    cwd: root,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0)
    throw new Error(`${command.join(" ")} ${args.join(" ")}: ${result.stderr}`);
  return JSON.parse(result.stdout) as T;
}

const OPTIONS = {
  label: { type: "string" },
  oracle: { type: "boolean", default: false },
  null: { type: "boolean", default: false },
  replay: { type: "string" },
  model: { type: "string" },
  provider: { type: "string", default: "anthropic" },
  effort: { type: "string", default: "medium" },
  reps: { type: "string", default: "1" },
  examples: { type: "string", default: "0" },
  only: { type: "string" },
  tasks: { type: "string" },
  xds: { type: "string" },
  concurrency: { type: "string", default: "4" },
} as const;

type Options = ReturnType<typeof parseArgs<{ options: typeof OPTIONS }>>["values"];

/** One run. Returns its numbers, which the runs that call no model are held to. */
async function run(values: Options): Promise<Summary> {
  const efforts = ["low", "medium", "high", "xhigh", "max"] as const;
  const effort = efforts.find((level) => level === values.effort);
  if (!effort) throw new Error(`--effort is one of ${efforts.join(", ")}`);
  const providers = ["anthropic", "claude-cli"] as const;
  const provider = providers.find((name) => name === values.provider);
  if (!provider) throw new Error(`--provider is one of ${providers.join(", ")}`);
  const mode = values.oracle ? "oracle" : values.null ? "null" : values.replay ? "replay" : "model";
  const model = values.model ?? "";
  if (mode === "model" && !model) throw new Error("A run that asks a model names it: --model <id>");
  const label = values.label ?? (mode === "model" ? model : mode);
  const out = join(runs, label);
  // A run that calls no model costs nothing to do again, and is always done again: answers kept
  // from before a change would hide what the change broke.
  if (mode === "oracle" || mode === "null") await rm(out, { recursive: true, force: true });
  await mkdir(join(out, "answers"), { recursive: true });

  const xds = xdsCommand(values.xds);
  const examples = await readJson<Example[]>(join(root, "a2ui/generated/v1/examples.json"));
  const { tasks: every } = await readJson<{ tasks: Task[] }>(
    join(import.meta.dirname, "tasks.json"),
  );

  // The catalogs the model is given: the core one, or a part of it under an ID of this run's
  // own, with the pointer catalog and A2UI's basic catalog, which lays the components out.
  const only = values.only?.split(",").filter(Boolean) ?? [];
  const core = xdsJson<CatalogDocument>(xds, [
    "a2ui",
    "catalog",
    ...(only.length > 0
      ? ["--only", only.join(","), "--catalog-id", "https://eval.xds.invalid/a2ui/v1/catalog.json"]
      : []),
  ]);
  const pointer = xdsJson<CatalogDocument>(xds, ["a2ui", "catalog", "pointer"]);
  const basic = await readJson<CatalogDocument>(
    join(root, "a2ui/vendor/a2ui/v1_0/basic_catalog.json"),
  );
  const catalogFiles: string[] = [];
  if (only.length > 0) {
    const file = join(out, "catalog.json");
    await writeFile(file, `${JSON.stringify(core, null, 2)}\n`);
    catalogFiles.push(file);
  }
  const known = new Set([core, pointer, basic].flatMap((doc) => Object.keys(doc.components)));
  const wanted = values.tasks?.split(",").filter(Boolean);
  const tasks = every.filter((task) => {
    if (wanted && !wanted.includes(task.id)) return false;
    // A task that needs a component the catalog was narrowed past is not this catalog's to do.
    const needs = [
      ...(task.expect.uses ?? []),
      ...(task.expect.anyOf ?? []).filter((group) => !group.some((name) => known.has(name))).flat(),
    ];
    return needs.every((name) => known.has(name));
  });
  if (tasks.length === 0) throw new Error("No task is left to run");

  const system = instructions(core, [pointer, basic]);
  const byName = new Map(examples.map((example) => [example.name, example]));
  let source: Source;
  if (mode === "oracle") {
    source = async (task) => ({
      text: JSON.stringify(byName.get(task.reference ?? "")?.messages ?? ""),
      stopReason: "end_turn",
      model: "oracle",
      usage: NO_USAGE,
    });
  } else if (mode === "null") {
    source = async () => ({ text: "", stopReason: "end_turn", model: "null", usage: NO_USAGE });
  } else if (mode === "replay") {
    const earlier = await readLines<Row>(join(runs, values.replay ?? "", "results.jsonl"));
    const rowOf = new Map(earlier.map((row) => [`${row.task}-${row.rep}`, row]));
    source = async (task, rep) => {
      const row = rowOf.get(`${task.id}-${rep}`);
      if (!row) throw new Error(`${values.replay} has no answer to ${task.id}, rep ${rep}`);
      return {
        text: await readFile(
          join(runs, values.replay ?? "", "answers", `${task.id}-${rep}.txt`),
          "utf8",
        ),
        stopReason: row.stopReason,
        model: row.model,
        usage: row.usage,
      };
    };
  } else if (provider === "claude-cli") {
    source = async (task) => {
      const shown = examplesText(pickExamples(examples, Number(values.examples), task.reference));
      return invokeClaudeCli({
        model,
        effort,
        system,
        ...(shown ? { appendSystem: shown } : {}),
        prompt: task.request,
        ceilingMs: CEILING_MS,
      });
    };
  } else {
    source = await modelSource(model, effort, system, examples, Number(values.examples));
  }

  // The oracle has an answer only where a task has a recorded case, and an earlier run only for
  // the tasks it was asked.
  const replayed = new Set(
    mode === "replay"
      ? (await readLines<Row>(join(runs, values.replay ?? "", "results.jsonl"))).map(
          (row) => row.task,
        )
      : [],
  );
  const asked =
    mode === "oracle"
      ? tasks.filter((task) => task.reference)
      : mode === "replay"
        ? tasks.filter((task) => replayed.has(task.id))
        : tasks;
  const reps = Math.max(1, Number(values.reps));
  const validate = validator(xds, catalogFiles);
  const results = join(out, "results.jsonl");
  const done = new Set((await readLines<Row>(results)).map((row) => `${row.task}-${row.rep}`));
  const queue = asked.flatMap((task) =>
    Array.from({ length: reps }, (_, rep) => ({ task, rep })).filter(
      ({ rep }) => !done.has(`${task.id}-${rep}`),
    ),
  );
  if (done.size > 0) console.log(`${label}: ${done.size} answers are kept from before.`);

  let answers = 0;
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { task, rep } = next;
      const started = performance.now();
      try {
        const answer = await source(task, rep);
        const latencyMs = Math.round(performance.now() - started);
        await writeFile(join(out, "answers", `${task.id}-${rep}.txt`), answer.text);
        const row: Row = {
          task: task.id,
          rep,
          model: answer.model,
          stopReason: answer.stopReason,
          ...grade(task, answer.text, answer.stopReason, validate),
          usage: answer.usage,
          latencyMs,
        };
        await appendFile(results, `${JSON.stringify(row)}\n`);
        answers += 1;
        console.log(
          `${row.pass ? "pass" : row.status === "scored" ? "fail" : row.status}  ${task.id}${reps > 1 ? ` #${rep}` : ""}${row.codes.length ? `  ${row.codes.join(", ")}` : ""}${row.missing.length ? `  ${row.missing.join("; ")}` : ""}`,
        );
      } catch (error) {
        // No answer to grade: the rig's, and no row of the results, so that a run started again
        // asks for it again.
        const failure = await failureOf(error);
        await appendFile(
          join(out, "errors.jsonl"),
          `${JSON.stringify({ task: task.id, rep, ...failure })}\n`,
        );
        console.log(`error ${task.id}  ${failure.kind}: ${failure.message}`);
        // A run that cannot reach the model at all (no credentials, no CLI to check with) fails
        // the same way for every task: it stops at the first, with nothing answered yet.
        if (failure.kind === "credentials" || (failure.kind === "harness" && answers === 0)) {
          queue.length = 0;
          process.exitCode = 1;
        }
      }
    }
  };
  const lanes = mode === "model" ? Math.max(1, Number(values.concurrency)) : 1;
  await Promise.all(Array.from({ length: lanes }, worker));

  const rows = await readLines<Row>(results);
  const failed = (await readLines(join(out, "errors.jsonl"))).length;
  const summary = summarize(rows, failed);
  const resolvedModel = rows[0]?.model ?? model;
  const dollars = mode === "model" ? cost(resolvedModel, summary.usage) : undefined;
  await writeFile(
    join(out, "summary.json"),
    `${JSON.stringify(
      {
        label,
        mode,
        ...(mode === "model"
          ? {
              provider,
              model: resolvedModel,
              requestedModel: model,
              effort,
              examples: Number(values.examples),
            }
          : {}),
        catalog: core.catalogId,
        components: Object.keys(core.components).length,
        tasks: asked.length,
        reps,
        ...(dollars === undefined ? {} : { cost: dollars }),
        summary,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`\n${describe(label, summary, dollars)}`);
  // A run whose rig failed is no measurement.
  if (failed > 0) process.exitCode = 1;
  return summary;
}

/**
 * The two runs that call no model, and what each must come to: every recorded case a valid, clean
 * answer to its task, and an empty answer no answer to any.
 */
async function baselines(values: Options) {
  const oracle = await run({ ...values, oracle: true, label: "oracle" });
  const none = await run({ ...values, null: true, label: "null" });
  const faults = [
    oracle.pass.rate < 1 && "a recorded case is not a valid answer to its task",
    oracle.clean.rate < 1 && "a recorded case breaks a rule of the design system",
    none.pass.count > 0 && "an empty answer passes",
    none.unparseable !== none.answered && "an empty answer was read as a surface",
  ].filter(Boolean);
  if (faults.length > 0) {
    console.error(`\nThe evaluation does not hold: ${faults.join("; ")}.`);
    process.exitCode = 1;
  } else {
    console.log("\nThe recorded cases all pass and an empty answer never does: the check holds.");
  }
}

async function compareRuns(before: string, after: string) {
  const load = async (label: string) => ({
    label,
    rows: await readLines<Row>(join(runs, label, "results.jsonl")),
    summary: (await readJson<{ summary: Summary }>(join(runs, label, "summary.json"))).summary,
  });
  console.log(compare(await load(before), await load(after)));
}

if (import.meta.main) {
  const [command, before, after] = process.argv.slice(2);
  if (command === "compare") {
    if (!before || !after) throw new Error("compare takes the labels of two runs");
    await compareRuns(before, after);
  } else {
    const { values } = parseArgs({ options: OPTIONS });
    const named = values.oracle || values.null || values.replay || values.model;
    await (named ? run(values) : baselines(values));
  }
}
