import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test, type TestContext } from "node:test";
import {
  type AndroidBundle,
  type AndroidInput,
  type AndroidRole,
  type Recipe,
  apkPath,
  appUri,
  readAndroidBundle,
  sameAndroidInputs,
  selectAndroidScreens,
  writeAndroidBundle,
} from "./android-artifacts.ts";

const recipe: Recipe = { revision: "commit-a", recipeHash: "recipe-a", version: "1.4.0" };
const input: AndroidInput = {
  ...recipe,
  abi: "x86_64",
  cliHash: "a".repeat(64),
  packageHash: "b".repeat(64),
};
const screens = ["colors", "buttons", "controls", "sheet", "text"].map((name) => ({
  name,
  query: `section=${name}`,
}));

async function fixture(t: TestContext, id: AndroidRole = "expo") {
  const dir = await mkdtemp(join(tmpdir(), "xds-android-artifact-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const apk = join(dir, "built.apk");
  await writeFile(apk, "independently built APK");
  await writeAndroidBundle(
    dir,
    {
      id,
      label: id,
      input,
      screens,
      themes: ["default", "brand"],
      app: {
        activity: "dev.xds.consumer/.MainActivity",
        uri: "xdsconsumer://design?{query}&theme={theme}",
      },
      ...(id === "oldest"
        ? { referenceUri: "xdsbare://design?{query}&source=1&theme={theme}" }
        : {}),
    },
    new Map([
      ["default", apk],
      ["brand", apk],
    ]),
  );
  const path = join(dir, id, "manifest.json");
  const edit = async (change: (bundle: AndroidBundle) => void) => {
    const bundle = JSON.parse(await readFile(path, "utf8")) as AndroidBundle;
    change(bundle);
    await writeFile(path, JSON.stringify(bundle));
  };
  return { dir, id, edit, read: () => readAndroidBundle(dir, id, recipe, "x86_64") };
}

test("a portable artifact shares one consumer APK across themes and retains its source route", async (t) => {
  const f = await fixture(t, "oldest");
  const bundle = await f.read();
  assert.equal(bundle.apks.default?.file, bundle.apks.brand?.file);
  assert.equal(apkPath(f.dir, bundle, "brand"), join(f.dir, "oldest/default.apk"));
  const referenceUri = bundle.referenceUri;
  assert.ok(referenceUri);
  assert.equal(
    appUri({ ...bundle.app, uri: referenceUri }, "section=controls&locale=ar-SA", "brand"),
    "xdsbare://design?section=controls&locale=ar-SA&source=1&theme=brand",
  );
});

test("a reference retains distinct compiled APKs for default and custom themes", async (t) => {
  const f = await fixture(t, "reference");
  const original = await f.read();
  const custom = join(f.dir, "custom.apk");
  await writeFile(custom, "custom token build");
  const source = join(f.dir, "built.apk");
  await writeAndroidBundle(
    f.dir,
    original,
    new Map([
      ["default", source],
      ["brand", custom],
    ]),
  );
  const bundle = await f.read();
  assert.notEqual(bundle.apks.default?.file, bundle.apks.brand?.file);
  assert.notEqual(bundle.apks.default?.sha256, bundle.apks.brand?.sha256);
});

test("an interrupted or altered artifact fails before an emulator can render it", async (t) => {
  const f = await fixture(t);
  await writeFile(join(f.dir, f.id, "default.apk"), "partial download");
  await assert.rejects(f.read, /checksum mismatch/);
});

test("stale revisions, recipes, versions and architectures are refused", async (t) => {
  for (const key of ["revision", "recipeHash", "version", "abi"] as const) {
    const f = await fixture(t);
    await f.edit((bundle) => {
      bundle.input[key] = "other";
    });
    await assert.rejects(f.read, /stale artifact|architecture/);
  }
});

test("reference and consumer inputs must name the same CLI, package and screen contract", async (t) => {
  const f = await fixture(t);
  const consumer = await f.read();
  for (const key of ["cliHash", "packageHash"] as const) {
    const reference = structuredClone(consumer);
    reference.input[key] = "c".repeat(64);
    assert.throws(() => sameAndroidInputs(reference, consumer), /build inputs differ/);
  }
  const reference = structuredClone(consumer);
  reference.screens.pop();
  assert.throws(() => sameAndroidInputs(reference, consumer), /screen contract differs/);
});

test("missing themes and independent bare-app references cannot silently drop coverage", async (t) => {
  const f = await fixture(t);
  await f.edit((bundle) => {
    delete bundle.apks.brand;
  });
  await assert.rejects(f.read, /missing brand APK/);
  const bare = await fixture(t, "oldest");
  await bare.edit((bundle) => {
    delete bundle.referenceUri;
  });
  await assert.rejects(bare.read, /independent source reference/);
  const consumer = await fixture(t);
  await consumer.edit((bundle) => {
    bundle.themes = ["default"];
    delete bundle.apks.brand;
  });
  const incomplete = await consumer.read();
  assert.throws(
    () => apkPath(consumer.dir, incomplete, "brand"),
    /does not include the brand theme/,
  );
  const extra = await fixture(t);
  await extra.edit((bundle) => {
    bundle.themes = ["default"];
  });
  await assert.rejects(extra.read, /theme coverage differs/);
});

test("artifact paths and preview URIs cannot escape their declared files or shell arguments", async (t) => {
  const f = await fixture(t);
  await f.edit((bundle) => {
    const apk = bundle.apks.default;
    assert.ok(apk);
    apk.file = "../built.apk";
  });
  await assert.rejects(f.read);
  const uri = await fixture(t);
  await uri.edit((bundle) => {
    bundle.app.uri = "xds://design?{query}'";
  });
  await assert.rejects(uri.read, /invalid preview URI/);
});

test("screen selection preserves smoke and full coverage and rejects empty or unknown selections", () => {
  assert.deepEqual(
    selectAndroidScreens(screens).map((screen) => screen.name),
    ["colors", "buttons", "controls", "sheet"],
  );
  assert.deepEqual(selectAndroidScreens(screens, undefined, true), screens);
  assert.deepEqual(selectAndroidScreens(screens, ["text"]), [screens[4]]);
  assert.throws(() => selectAndroidScreens(screens, []), /at least one/);
  assert.throws(() => selectAndroidScreens(screens, ["missing"]), /unknown Android screens/);
});

test("the comparison CLI validates artifacts in a checkout without JS dependencies or an Android SDK", async (t) => {
  const f = await fixture(t);
  const checkout = join(f.dir, "checkout");
  const root = resolve(import.meta.dirname, "../..");
  for (const path of [
    "npm/react-native/consumer.ts",
    "npm/react-native/android-artifacts.ts",
    "npm/react-native/android-compare.ts",
    "npm/react-native/android-timings.ts",
    "npm/react-native/build.ts",
    "npm/react-native/source.ts",
    "npm/react-native/eject.ts",
    "npm/release-version.ts",
    "npm/web/consumer/brand.json",
    "npm/web/consumer/variants.json",
    "maven/emulator.ts",
    "maven/beside.ts",
    "maven/downloads.ts",
    "maven/png.ts",
    "cli/Cargo.toml",
  ]) {
    await mkdir(dirname(join(checkout, path)), { recursive: true });
    await copyFile(join(root, path), join(checkout, path));
  }
  const result = spawnSync(
    process.execPath,
    [join(checkout, "npm/react-native/android-compare.ts"), "--artifacts", f.dir, "--app", "expo"],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        GITHUB_SHA: "different-revision",
        ANDROID_HOME: join(f.dir, "no-sdk"),
      },
    },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /stale artifact \(revision\)/);
  assert.ok(!result.stderr.includes("ERR_MODULE_NOT_FOUND"));
});
