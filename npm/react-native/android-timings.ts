import { appendFileSync } from "node:fs";

function report(phase: string, started: number, ok: boolean) {
  const seconds = Math.round((performance.now() - started) / 10) / 100;
  console.log(`ANDROID_TIMING ${JSON.stringify({ phase, seconds, ok })}`);
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) appendFileSync(summary, `- ${phase}: ${seconds}s${ok ? "" : " (failed)"}\n`);
}

/** Keep phase costs in the log even when a build or a comparison fails. */
export function timed<T>(phase: string, action: () => T): T {
  const started = performance.now();
  let ok = false;
  try {
    const result = action();
    ok = true;
    return result;
  } finally {
    report(phase, started, ok);
  }
}

export async function timedAsync<T>(phase: string, action: () => Promise<T>): Promise<T> {
  const started = performance.now();
  let ok = false;
  try {
    const result = await action();
    ok = true;
    return result;
  } finally {
    report(phase, started, ok);
  }
}
