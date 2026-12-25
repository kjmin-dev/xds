// Runs the steps of a library's consumer check beside each other. Most of a check is separate
// projects that wait for a compiler or for a download, which one after another take minutes that
// a machine of four cores does not need.

import { spawn } from "node:child_process";
import { setTimeout as after } from "node:timers/promises";
export { lanes } from "../packages/ui-core/scripts/lanes.ts";
import { type DownloadOptions, GRADLE_RETRIES, retryArguments, retryDelay } from "./downloads.ts";

/**
 * Runs a command to its end, and gives what it printed: all of it in order, under the command and
 * the time it took, and its error output alone.
 */
function runHeld(command: string, args: string[], cwd: string, env?: NodeJS.ProcessEnv) {
  const started = Date.now();
  return new Promise<{ status: number | string; output: string; errors: string }>(
    (resolve, reject) => {
      const child = spawn(command, args, {
        cwd,
        env: { ...process.env, ...env },
        stdio: ["ignore", "pipe", "pipe"],
      });
      const output: Buffer[] = [];
      const errors: Buffer[] = [];
      child.stdout.on("data", (chunk: Buffer) => output.push(chunk));
      child.stderr.on("data", (chunk: Buffer) => {
        output.push(chunk);
        errors.push(chunk);
      });
      child.on("error", reject);
      child.on("close", (code, signal) => {
        const seconds = ((Date.now() - started) / 1000).toFixed(1);
        resolve({
          status: code ?? signal ?? "no status",
          output: `$ ${[command, ...args].join(" ")} (${seconds} s)\n${Buffer.concat(output).toString()}`,
          errors: Buffer.concat(errors).toString(),
        });
      });
    },
  );
}

/**
 * Runs a command beside other work, and fails when it fails. What it prints is held until it
 * ends, so that the output of two that run at once does not mix.
 */
export async function runBeside(
  command: string,
  args: string[],
  cwd: string,
  env?: NodeJS.ProcessEnv,
): Promise<void> {
  const { status, output } = await runHeld(command, args, cwd, env);
  process.stdout.write(output);
  if (status !== 0) throw new Error(`${command} ${args.join(" ")} exited with ${status}`);
}

/** `runDownloading` beside other work: the command runs again when it failed on a download. */
export async function runDownloadingBeside(
  command: string,
  args: string[],
  cwd: string,
  options: DownloadOptions = {},
): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    const { status, output, errors } = await runHeld(
      command,
      retryArguments(args, attempt, options),
      cwd,
      options.env,
    );
    process.stdout.write(output);
    if (status === 0) return;
    const failure = `${command} ${args.join(" ")} exited with ${status}`;
    await after(retryDelay(failure, errors, attempt, options.waits) * 1000);
  }
}

/** `runGradle` beside other work. */
export function runGradleBeside(gradlew: string, args: string[], cwd: string): Promise<void> {
  return runDownloadingBeside(gradlew, [...args, ...GRADLE_RETRIES], cwd, {
    retryArgs: ["--refresh-dependencies"],
  });
}
