import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { failedDownload, runDownloading } from "./downloads.ts";

const root = resolve(import.meta.dirname, "..");

/** Extracts one job block from a workflow YAML file by its two-space key. */
function workflowJob(yaml: string, name: string): string {
  const match = yaml.match(
    new RegExp(`^  ${name}:\\n([\\s\\S]*?)(?=^  [a-z0-9-]+:\\n|(?![\\s\\S]))`, "m"),
  );
  assert.ok(match, `workflow has no job "${name}"`);
  return match[1] ?? "";
}

// What Flutter's included Gradle build printed when plugins.gradle.org redirected to Maven Central
// and received HTTP 429 on a shared GitHub Actions runner (v1.2.0, run 47317019987).
const FLUTTER_429_FAILURE = `FAILURE: Build failed with an exception.

* What went wrong:
Error resolving plugin [id: 'dev.flutter.flutter-plugin-loader', version: '1.0.0']
> A problem occurred configuring project ':gradle'.
   > Could not resolve all artifacts for configuration 'classpath'.
      > Could not resolve org.jetbrains.kotlin:kotlin-stdlib:2.3.20.
         > Repository Gradle Central Plugin Repository is disabled due to earlier error below:
            > Could not resolve org.jetbrains.kotlin:kotlin-gradle-plugins-bom:2.2.20.
               > Could not get resource 'https://plugins.gradle.org/m2/org/jetbrains/kotlin/kotlin-gradle-plugins-bom/2.2.20/kotlin-gradle-plugins-bom-2.2.20.pom'.
                  > Could not GET 'https://repo.maven.apache.org/maven2/org/jetbrains/kotlin/kotlin-gradle-plugins-bom/2.2.20/kotlin-gradle-plugins-bom-2.2.20.pom'. Received status code 429 from server: Too Many Requests
`;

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
  assert.ok(failedDownload(FLUTTER_429_FAILURE));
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

test("every Gradle job in CI and release installs the Maven Central mirror init script", async () => {
  const mirror = await readFile(join(root, "maven/mirror.init.gradle"), "utf8");
  assert.ok(mirror.includes("https://maven-central.storage-download.googleapis.com/maven2/"));

  const install = "cp maven/mirror.init.gradle ~/.gradle/init.d/";
  const ci = await readFile(join(root, ".github/workflows/ci.yml"), "utf8");
  for (const job of ["kotlin", "flutter", "library-compose", "library-flutter"]) {
    assert.ok(
      workflowJob(ci, job).includes(install),
      `ci.yml job "${job}" must install maven/mirror.init.gradle`,
    );
  }

  const release = await readFile(join(root, ".github/workflows/release.yml"), "utf8");
  for (const job of [
    "react-native-android-build",
    "react-native-android-oldest",
    "maven",
    "maven-apple",
    "maven-android",
    "flutter",
  ]) {
    assert.ok(
      workflowJob(release, job).includes(install),
      `release.yml job "${job}" must install maven/mirror.init.gradle`,
    );
  }
});

test("release.yml restores Gradle caches read-only and never before building published artifacts", async () => {
  const release = await readFile(join(root, ".github/workflows/release.yml"), "utf8");
  assert.ok(!release.includes("actions/cache/save"), "release.yml must never save caches");

  const mavenBuild = workflowJob(release, "maven");
  assert.ok(
    !mavenBuild.includes("actions/cache/restore"),
    "the published Compose build must not read a cross-run Gradle cache",
  );

  const mavenAndroid = workflowJob(release, "maven-android");
  assert.ok(
    mavenAndroid.includes("actions/cache/restore@"),
    "maven-android should restore main's Gradle cache read-only",
  );

  const flutter = workflowJob(release, "flutter");
  const buildPos = flutter.indexOf("node pub-dev/build.ts");
  const restorePos = flutter.indexOf("actions/cache/restore@");
  const checkPos = flutter.indexOf("node pub-dev/consumer.ts --skip-build");
  assert.ok(buildPos !== -1 && restorePos !== -1 && checkPos !== -1);
  assert.ok(
    buildPos < restorePos && restorePos < checkPos,
    "flutter must build pub-dev/dist/xds_ui before restoring the Gradle cache for the consumer check",
  );
});
