import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { failedDownload, runDownloading } from "./downloads.ts";

// What the Compose check printed when Maven Central and the Plugin Portal both failed it.
const PLUGIN_FAILURE = `FAILURE: Build failed with an exception.

* What went wrong:
Plugin [id: 'org.jetbrains.kotlin.plugin.compose', version: '2.4.21', apply: false] was not found in any of the following sources:

- Gradle Core Plugins (plugin is not in 'org.gradle' namespace)
- Included Builds (No included builds contain this plugin)
- Plugin Repositories (could not resolve plugin artifact 'org.jetbrains.kotlin.plugin.compose:org.jetbrains.kotlin.plugin.compose.gradle.plugin:2.4.21')
  Searched in the following repositories:
    Google
    MavenRepo
    Gradle Central Plugin Repository
`;

test("a failed download is told from a failed build", () => {
  assert.ok(failedDownload(PLUGIN_FAILURE));
  assert.ok(
    failedDownload(
      "> Could not GET 'https://repo.maven.apache.org/maven2/x.pom'. Received status code 502 from server: Bad Gateway",
    ),
  );
  assert.ok(
    failedDownload('Exception in thread "main" java.net.SocketException: Connection reset'),
  );
  assert.ok(failedDownload("> Could not download kotlin-stdlib-2.4.21.jar\n   > Read timed out"));
  assert.ok(!failedDownload("e: file:///app/Main.kt:3:5 Unresolved reference 'Button'."));
  assert.ok(
    !failedDownload(
      "> Task :app:compileDebugKotlin FAILED\nCompilation error. See log for more details",
    ),
  );
  assert.ok(!failedDownload("1 pictures differ. Both sides of each are in /tmp/compare."));
});

/** A command that fails `failures` times with `message` on its error output, then succeeds. */
async function flaky(failures: number, message: string) {
  const dir = await mkdtemp(join(tmpdir(), "xds-downloads-"));
  const count = join(dir, "count");
  await writeFile(count, "0");
  const script = join(dir, "build.mjs");
  await writeFile(
    script,
    `import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
const n = Number(readFileSync(${JSON.stringify(count)}, "utf8")) + 1;
writeFileSync(${JSON.stringify(count)}, String(n));
appendFileSync(${JSON.stringify(join(dir, "args"))}, process.argv.slice(2).join(" ") + "\\n");
if (n <= ${failures}) { process.stderr.write(${JSON.stringify(message)}); process.exit(1); }
`,
  );
  return {
    dir,
    run: (waits: number[]) =>
      runDownloading(process.execPath, [script, "build"], dir, { waits, retryArgs: ["--refresh"] }),
    attempts: async () => Number(await readFile(count, "utf8")),
    args: async () => (await readFile(join(dir, "args"), "utf8")).trim().split("\n"),
  };
}

test("a build that failed on a download runs again, with the arguments of a retry", async () => {
  const command = await flaky(2, PLUGIN_FAILURE);
  try {
    command.run([0, 0]);
    assert.equal(await command.attempts(), 3);
    assert.deepEqual(await command.args(), ["build", "build --refresh", "build --refresh"]);
  } finally {
    await rm(command.dir, { recursive: true });
  }
});

test("a build fails once its attempts are spent", async () => {
  const command = await flaky(3, PLUGIN_FAILURE);
  try {
    assert.throws(() => command.run([0, 0]), /exited with 1/);
    assert.equal(await command.attempts(), 3);
  } finally {
    await rm(command.dir, { recursive: true });
  }
});

test("a build that failed on anything else fails at once", async () => {
  const command = await flaky(1, "e: Main.kt:3:5 Unresolved reference 'Button'.");
  try {
    assert.throws(() => command.run([0, 0]), /exited with 1/);
    assert.equal(await command.attempts(), 1);
  } finally {
    await rm(command.dir, { recursive: true });
  }
});
