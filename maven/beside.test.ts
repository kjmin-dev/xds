import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { lanes, runBeside, runDownloadingBeside } from "./beside.ts";

const here = import.meta.dirname;

/** Runs a script that fails twice with `message`, and gives the arguments of each attempt. */
async function attempts(message: string) {
  const dir = await mkdtemp(join(tmpdir(), "xds-beside-"));
  const log = join(dir, "log");
  await writeFile(log, "");
  const script = `
    const { appendFileSync, readFileSync } = require("node:fs");
    appendFileSync(${JSON.stringify(log)}, process.argv.slice(1).join(" ") + "\\n");
    if (readFileSync(${JSON.stringify(log)}, "utf8").split("\\n").length <= 3) {
      process.stderr.write(${JSON.stringify(message)});
      process.exit(1);
    }`;
  let failure: string | undefined;
  try {
    await runDownloadingBeside(process.execPath, ["-e", script, "build"], dir, {
      waits: [0, 0],
      retryArgs: ["refresh"],
    });
  } catch (error) {
    failure = String(error);
  }
  const made = (await readFile(log, "utf8")).trim().split("\n");
  await rm(dir, { recursive: true });
  return { made, failure };
}

test("a build beside other work runs again on a failed download, and on nothing else", async () => {
  const [download, compile] = await Promise.all([
    attempts("> Could not resolve org.jetbrains.kotlin:kotlin-stdlib:2.4.21."),
    attempts("e: Main.kt:3:5 Unresolved reference 'Button'."),
  ]);
  assert.deepEqual(download.made, ["build", "build refresh", "build refresh"]);
  assert.equal(download.failure, undefined);
  assert.deepEqual(compile.made, ["build"]);
  assert.match(compile.failure ?? "", /exited with 1/);
});

test("a command beside other work fails when it exits with an error or does not start", async () => {
  await runBeside(process.execPath, ["-e", ""], here);
  await assert.rejects(runBeside(process.execPath, ["-e", "process.exit(3)"], here), /with 3/);
  await assert.rejects(runBeside("no-such-command", [], here), /ENOENT/);
});

test("lanes run as many tasks at once as they are, and go on after one that fails", async () => {
  const beside = lanes(2);
  let running = 0;
  let most = 0;
  const results = await Promise.allSettled(
    [1, 2, 3, 4, 5].map((n) =>
      beside(async () => {
        most = Math.max(most, ++running);
        await new Promise((resolve) => setImmediate(resolve));
        running--;
        if (n === 2) throw new Error("the second");
        return n;
      }),
    ),
  );
  assert.equal(most, 2);
  assert.deepEqual(
    results.map((result) => (result.status === "fulfilled" ? result.value : "failed")),
    [1, "failed", 3, 4, 5],
  );
});
