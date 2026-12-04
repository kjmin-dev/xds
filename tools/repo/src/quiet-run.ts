// Runs a verification command quietly so passing checks add one line to an agent's context
// instead of thousands of lines of passing test or build logs. On failure, writes the complete
// combined output to a log file and prints the trailing lines to stderr.
//
//   node tools/repo/src/quiet-run.ts [--tail <lines>] [--log <file>] -- <command> [args...]

import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";

export type QuietResult = {
  code: number;
  durationMs: number;
  output: string;
};

/** Formats the trailing `limit` lines of `output` (preserving trailing newline handling). */
export function tailLines(output: string, limit: number): string {
  const normalized = output.replace(/\r\n/g, "\n").replace(/\n$/, "");
  if (!normalized) return "";
  const lines = normalized.split("\n");
  if (lines.length <= limit) return normalized;
  return `... (${lines.length - limit} earlier lines omitted)\n${lines.slice(-limit).join("\n")}`;
}

/** Runs `command` with `args`, capturing combined stdout and stderr. */
export function runCaptured(
  command: string,
  args: readonly string[],
  cwd: string = process.cwd(),
): Promise<QuietResult> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const child = spawn(command, args, {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
    });
    const chunks: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.on("error", reject);
    child.on("close", (code, signal) => {
      const exitCode = code ?? (signal ? 128 : 1);
      resolve({
        code: exitCode,
        durationMs: Date.now() - started,
        output: Buffer.concat(chunks).toString("utf8"),
      });
    });
  });
}

function defaultLogPath(command: string): string {
  const safe = command.replace(/[^a-zA-Z0-9._-]+/g, "_");
  return join(tmpdir(), `xds-quiet-run-${safe}-${Date.now()}-${process.pid}.log`);
}

if (import.meta.main) {
  const separator = process.argv.indexOf("--");
  const flagArgs = separator === -1 ? process.argv.slice(2) : process.argv.slice(2, separator);
  const cmdArgs = separator === -1 ? [] : process.argv.slice(separator + 1);

  const { values, positionals } = parseArgs({
    args: flagArgs,
    options: {
      tail: { type: "string", default: "80" },
      log: { type: "string" },
    },
    allowPositionals: true,
  });

  const commandLine = cmdArgs.length > 0 ? cmdArgs : positionals;
  const [command, ...args] = commandLine;
  if (!command) {
    console.error(
      "Usage: node tools/repo/src/quiet-run.ts [--tail <lines>] [--log <file>] -- <command> [args...]",
    );
    process.exit(2);
  }
  const tail = Number.parseInt(values.tail, 10);
  if (!Number.isInteger(tail) || tail < 1) {
    console.error(`--tail must be a positive integer, got "${values.tail}"`);
    process.exit(2);
  }

  const label = [command, ...args].join(" ");
  const result = await runCaptured(command, args);
  const seconds = (result.durationMs / 1000).toFixed(1);

  if (result.code === 0) {
    if (values.log) {
      await mkdir(dirname(values.log), { recursive: true });
      await writeFile(values.log, result.output);
    }
    console.log(`PASS (${seconds}s): ${label}`);
  } else {
    const logPath = values.log ?? defaultLogPath(command);
    await mkdir(dirname(logPath), { recursive: true });
    await writeFile(logPath, result.output);
    console.error(`FAIL (exit ${result.code}, ${seconds}s): ${label}`);
    console.error(`Full log: ${logPath}`);
    const excerpt = tailLines(result.output, tail);
    if (excerpt) console.error(excerpt);
    process.exit(result.code);
  }
}
