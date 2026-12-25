import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { releaseVersion } from "../release-version.ts";

export type Theme = "default" | "brand";
export const THEMES: Theme[] = ["default", "brand"];
export const ANDROID_ROLES = ["reference", "expo", "expo-ejected", "oldest", "newest"] as const;
export type AndroidRole = (typeof ANDROID_ROLES)[number];
export type ConsumerRole = Exclude<AndroidRole, "reference">;
export type Screen = { name: string; query: string };
export const SMOKE_SCREENS = ["colors", "buttons", "controls", "sheet"];
export type AndroidApp = { activity: string; uri: string };

export type Recipe = { revision: string; recipeHash: string; version: string };
export type AndroidInput = Recipe & { abi: string; cliHash: string; packageHash: string };
export type AndroidBundle = {
  schemaVersion: 1;
  id: AndroidRole;
  label: string;
  input: AndroidInput;
  app: AndroidApp;
  referenceUri?: string;
  themes: Theme[];
  screens: Screen[];
  apks: Partial<Record<Theme, { file: string; sha256: string }>>;
};

const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
export const androidAbi = () => (process.arch === "arm64" ? "arm64-v8a" : "x86_64");

/** Check the consumer recipes and theme inputs again before booting a comparison emulator. */
export async function androidRecipe(root: string): Promise<Recipe> {
  const paths = [
    "npm/react-native/consumer.ts",
    "npm/react-native/android-artifacts.ts",
    "npm/react-native/android-compare.ts",
    "npm/react-native/android-timings.ts",
    "npm/react-native/build.ts",
    "npm/react-native/source.ts",
    "npm/react-native/eject.ts",
    "npm/web/consumer/brand.json",
    "npm/web/consumer/variants.json",
    "maven/emulator.ts",
    "maven/beside.ts",
    "maven/downloads.ts",
    "maven/png.ts",
  ];
  const digest = createHash("sha256");
  for (const path of paths) digest.update(path).update(await readFile(join(root, path)));
  return {
    revision:
      process.env.GITHUB_SHA ??
      execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(),
    recipeHash: digest.digest("hex"),
    version: await releaseVersion(root),
  };
}

export async function androidInput(
  root: string,
  cli: string,
  packageDir: string,
): Promise<AndroidInput> {
  const digest = createHash("sha256");
  // Artifact downloads change mtimes and modes, so identity depends only on paths and bytes.
  const files = (await readdir(packageDir, { recursive: true, withFileTypes: true }))
    .filter((file) => file.isFile())
    .map((file) => join(file.parentPath, file.name))
    .sort();
  for (const file of files) {
    digest.update(file.slice(packageDir.length)).update(await readFile(file));
  }
  return {
    ...(await androidRecipe(root)),
    abi: androidAbi(),
    cliHash: hash(await readFile(cli)),
    packageHash: digest.digest("hex"),
  };
}

export function appUri(app: AndroidApp, query: string, theme: Theme): string {
  return app.uri.replace("{query}", query).replace("{theme}", theme);
}

export function selectAndroidScreens(screens: Screen[], names?: string[], full = false): Screen[] {
  const selected = names ?? (full ? screens.map((screen) => screen.name) : SMOKE_SCREENS);
  assert.ok(selected.length > 0, "select at least one screen");
  const unknown = selected.filter((name) => !screens.some((screen) => screen.name === name));
  assert.equal(unknown.length, 0, `unknown Android screens: ${unknown.join(", ")}`);
  return screens.filter((screen) => selected.includes(screen.name));
}

export async function writeAndroidBundle(
  directory: string,
  bundle: Omit<AndroidBundle, "schemaVersion" | "apks">,
  apks: ReadonlyMap<Theme, string>,
): Promise<void> {
  const output = join(directory, bundle.id);
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  const files = new Map<string, string>();
  const entries: AndroidBundle["apks"] = {};
  for (const theme of bundle.themes) {
    const source = apks.get(theme);
    assert.ok(source, `${bundle.id}: missing ${theme} APK`);
    let file = files.get(source);
    if (!file) {
      file = `${theme}.apk`;
      await copyFile(source, join(output, file));
      files.set(source, file);
    }
    entries[theme] = { file, sha256: hash(await readFile(join(output, file))) };
  }
  await writeFile(
    join(output, "manifest.json"),
    `${JSON.stringify({ schemaVersion: 1, ...bundle, apks: entries }, null, 2)}\n`,
  );
}

function validUri(uri: unknown): uri is string {
  return (
    typeof uri === "string" &&
    /^[a-z][a-z0-9]*:\/\/design\?\{query\}(?:&source=1)?(?:&theme=\{theme\})?$/.test(uri)
  );
}

export async function readAndroidBundle(
  directory: string,
  id: AndroidRole,
  recipe: Recipe,
  abi = androidAbi(),
): Promise<AndroidBundle> {
  const where = join(directory, id);
  const bundle = JSON.parse(await readFile(join(where, "manifest.json"), "utf8")) as AndroidBundle;
  assert.equal(bundle.schemaVersion, 1, `${id}: unsupported artifact schema`);
  assert.equal(bundle.id, id, `${id}: artifact belongs to another app`);
  for (const key of ["revision", "recipeHash", "version"] as const) {
    assert.equal(bundle.input[key], recipe[key], `${id}: stale artifact (${key})`);
  }
  assert.equal(bundle.input.abi, abi, `${id}: APK architecture differs from this emulator`);
  for (const key of ["cliHash", "packageHash"] as const) {
    assert.match(bundle.input[key], /^[a-f0-9]{64}$/, `${id}: missing ${key}`);
  }
  assert.ok(validUri(bundle.app.uri), `${id}: invalid preview URI`);
  assert.match(bundle.app.activity, /^[a-zA-Z0-9_.]+\/[a-zA-Z0-9_.$]+$/);
  assert.ok(typeof bundle.label === "string" && bundle.label.length > 0);
  if (id === "oldest" || id === "newest") {
    assert.ok(
      validUri(bundle.referenceUri) && bundle.referenceUri.includes("&source=1"),
      `${id}: missing independent source reference`,
    );
  } else {
    assert.equal(bundle.referenceUri, undefined);
  }
  assert.ok(Array.isArray(bundle.themes) && bundle.themes.length > 0);
  assert.equal(new Set(bundle.themes).size, bundle.themes.length);
  assert.ok(Array.isArray(bundle.screens) && bundle.screens.length > 0);
  assert.equal(new Set(bundle.screens.map((screen) => screen.name)).size, bundle.screens.length);
  for (const screen of bundle.screens) {
    assert.match(screen.name, /^[a-z0-9-]+$/);
    assert.match(screen.query, /^[a-zA-Z0-9_%=&.+-]+$/);
  }
  for (const theme of bundle.themes) {
    assert.ok(THEMES.includes(theme), `${id}: unknown theme`);
    const apk = bundle.apks[theme];
    assert.ok(apk, `${id}: missing ${theme} APK`);
    assert.ok(apk.file === basename(apk.file) && /^[a-z-]+\.apk$/.test(apk.file));
    assert.equal(
      hash(await readFile(join(where, apk.file))),
      apk.sha256,
      `${id}: ${theme} APK checksum mismatch`,
    );
  }
  assert.deepEqual(
    Object.keys(bundle.apks).sort(),
    [...bundle.themes].sort(),
    `${id}: APK theme coverage differs from the manifest`,
  );
  return bundle;
}

/** A reference built from another CLI/package pair must never make a consumer pass. */
export function sameAndroidInputs(reference: AndroidBundle, consumer: AndroidBundle) {
  assert.deepEqual(reference.input, consumer.input, `${consumer.id}: build inputs differ`);
  assert.deepEqual(reference.screens, consumer.screens, `${consumer.id}: screen contract differs`);
}

export function apkPath(directory: string, bundle: AndroidBundle, theme: Theme): string {
  const apk = bundle.apks[theme];
  assert.ok(apk, `${bundle.id}: artifact does not include the ${theme} theme`);
  return join(directory, bundle.id, apk.file);
}
