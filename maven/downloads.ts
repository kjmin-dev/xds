// Runs a build that downloads its dependencies, again when the download failed.
//
// A Gradle build on a new runner downloads Gradle, its plugins and every dependency. Maven
// Central and the Gradle Plugin Portal fail now and then for longer than Gradle's own retries
// last: the Compose check on Android failed twice in 18 seconds that way, resolving the Compose
// compiler plugin from both (v1.0.0's third attempt, run 47018571651, and the rehearsal
// 47040277665), and the same sources passed on the next attempt. So a build that fails on a
// download waits and runs again, and a build that fails on anything else fails at once.

import { spawnSync } from "node:child_process";

/**
 * What a failed download prints, in Gradle's words and in the JVM's, through the Gradle wrapper,
 * Gradle itself, or Flutter's and React Native's builds around it. A compile error, a failed test
 * or a picture that differs prints none of them.
 */
const DOWNLOAD_FAILURE = [
  /could not resolve/i,
  /could not (?:get|head|download)\b/i,
  /could not install gradle distribution/i,
  /\b(?:read|connect) timed out\b/i,
  /\bconnection (?:reset|refused|timed out)\b/i,
  /remote host terminated the handshake/i,
  /\b(?:UnknownHost|Socket|SSLHandshake|NoRouteToHost)Exception\b/,
  /\breceived status code (?:408|429|5\d\d)\b/i,
];

/** Seconds to wait before each further attempt: three attempts in all, over two minutes. */
const WAITS = [30, 90];

/**
 * Gradle's own retries of a request that failed for a reason that may pass (a timeout, a 5xx or
 * a 429), with a longer backoff than its default of three tries from one second.
 */
export const GRADLE_RETRIES = [
  "-Dorg.gradle.internal.repository.max.retries=6",
  "-Dorg.gradle.internal.repository.initial.backoff=2000",
];

/** Whether a failed build's error output says a download failed. */
export function failedDownload(output: string): boolean {
  return DOWNLOAD_FAILURE.some((pattern) => pattern.test(output));
}

function wait(seconds: number) {
  // The callers run their builds synchronously, one after another; a blocked thread is what
  // they would have between two attempts anyway.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000);
}

export type DownloadOptions = {
  env?: NodeJS.ProcessEnv | undefined;
  retryArgs?: string[];
  waits?: number[] | undefined;
};

/** The arguments of an attempt, from 0: `retryArgs` are added to every one after the first. */
export function retryArguments(args: string[], attempt: number, options: DownloadOptions) {
  return attempt === 0 ? args : [...args, ...(options.retryArgs ?? [])];
}

/**
 * How many seconds to wait after a failed attempt for the next one. Throws `failure` when the
 * attempt did not fail on a download, or was the last.
 */
export function retryDelay(failure: string, errors: string, attempt: number, waits = WAITS) {
  const delay = waits[attempt];
  if (delay === undefined || !failedDownload(errors)) throw new Error(failure);
  console.error(
    `${failure} on a failed download; trying again in ${delay} s (attempt ${attempt + 2} of ${waits.length + 1})`,
  );
  return delay;
}

/**
 * Runs `command` as `execFileSync` would, with its output on this process's, and again after a
 * wait when it failed on a download. Its error output is held until it ends, to be read.
 * `retryArgs` are added to every attempt after the first: Gradle's `--refresh-dependencies`, so
 * that nothing it noted while a repository failed stands in for the repository.
 */
export function runDownloading(
  command: string,
  args: string[],
  cwd: string,
  options: DownloadOptions = {},
) {
  for (let attempt = 0; ; attempt++) {
    const result = spawnSync(command, retryArguments(args, attempt, options), {
      cwd,
      env: { ...process.env, ...options.env },
      stdio: ["ignore", "inherit", "pipe"],
      maxBuffer: 1024 * 1024 * 1024,
    });
    const errors = result.stderr?.toString() ?? "";
    process.stderr.write(errors);
    if (result.error) throw result.error;
    if (result.status === 0) return;
    const failure = `${command} ${args.join(" ")} exited with ${result.status ?? result.signal}`;
    wait(retryDelay(failure, errors, attempt, options.waits));
  }
}

/** Runs a Gradle wrapper with `runDownloading`, Gradle's longer retries and a refresh on retry. */
export function runGradle(gradlew: string, args: string[], cwd: string, env?: NodeJS.ProcessEnv) {
  runDownloading(gradlew, [...args, ...GRADLE_RETRIES], cwd, {
    env,
    retryArgs: ["--refresh-dependencies"],
  });
}
