// Compare already-built Android consumers without installing JavaScript dependencies or Gradle.
// Each build artifact carries its input identity and APK checksums so a stale reference fails.
import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { type Emulator, startEmulator, takeSame } from "../../maven/emulator.ts";
import { decodePng, describeDifference, difference, isBlank } from "../../maven/png.ts";
import {
  ANDROID_ROLES,
  THEMES,
  type AndroidApp as App,
  type ConsumerRole,
  type Theme,
  androidRecipe,
  apkPath,
  appUri,
  readAndroidBundle,
  sameAndroidInputs,
  selectAndroidScreens,
} from "./android-artifacts.ts";
import { timedAsync } from "./android-timings.ts";

export type CompareOptions = {
  artifacts: string;
  apps: ConsumerRole[];
  themes?: Theme[];
  screen?: string[];
  full?: boolean;
  work?: string;
  out?: string;
};

export async function compareAndroid(options: CompareOptions): Promise<number> {
  const root = resolve(import.meta.dirname, "../..");
  const recipe = await androidRecipe(root);
  const themes = options.themes ?? THEMES;
  assert.ok(options.apps.length > 0, "select at least one Android consumer");
  assert.ok(themes.length > 0 && themes.every((theme) => THEMES.includes(theme)));
  const consumers = await Promise.all(
    options.apps.map((id) => readAndroidBundle(options.artifacts, id, recipe)),
  );
  const first = consumers[0];
  assert.ok(first);
  for (const consumer of consumers) sameAndroidInputs(first, consumer);
  const needsReference = options.apps.some((id) => id === "expo" || id === "expo-ejected");
  const reference = needsReference
    ? await readAndroidBundle(options.artifacts, "reference", recipe)
    : undefined;
  if (reference) sameAndroidInputs(reference, first);
  const list = selectAndroidScreens(first.screens, options.screen, options.full);
  // Validate every requested theme before starting the emulator, including the source APKs.
  for (const bundle of [...consumers, ...(reference ? [reference] : [])]) {
    for (const theme of themes) apkPath(options.artifacts, bundle, theme);
  }
  const work = options.work ?? join(tmpdir(), "xds-rn-android-render");
  const out = options.out ?? join(tmpdir(), "xds-rn-consumer-compare");
  await rm(out, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  let differences = 0;
  async function shoot(emulator: Emulator, app: App, uri: string): Promise<Buffer> {
    const [pkg = app.activity, activity = app.activity] = app.activity.split("/");
    emulator.adb(["shell", "am", "force-stop", pkg]);
    try {
      // The device's shell reads the command line: the address is quoted for its `&`s.
      emulator.adb([
        "shell",
        "am",
        "start",
        "-W",
        "-a",
        "android.intent.action.VIEW",
        "-d",
        `'${uri}'`,
        "-n",
        app.activity,
      ]);
    } catch {
      console.log(`  ${uri}: the launch was not reported`);
    }
    const ready = (picture: Buffer) => {
      if (isBlank(decodePng(picture))) return false;
      const windows = emulator.adb(["shell", "dumpsys", "window"]).toString();
      return (
        !windows.includes(`Splash Screen ${pkg}`) &&
        (windows.match(/mCurrentFocus=.*/)?.[0].includes(activity) ?? false)
      );
    };
    await sleep(2000);
    let last = emulator.screenshot();
    for (let tries = 0; tries < 40; tries++) {
      await sleep(700);
      const next = emulator.screenshot();
      if (next.equals(last) && ready(next) && (await emulator.demoMode())) return next;
      last = next;
    }
    throw new Error(`${uri} did not settle on a drawn screen`);
  }

  /**
   * Each screen of one app beside the same screen of the other, in both modes, one right after
   * the other, until a picture of the one is the same as a picture of the other (`takeSame`),
   * three times each at most. Every picture of a screen that never matched is kept.
   */
  async function compareApps(
    emulator: Emulator,
    label: string,
    pair: [reference: App, referenceTheme: Theme, library: App, libraryTheme: Theme],
    list: { name: string; query: string }[],
  ): Promise<Map<string, Buffer>> {
    const [reference, referenceTheme, library, libraryTheme] = pair;
    const drawn = new Map<string, Buffer>();
    let differ = 0;
    for (const mode of ["light", "dark"]) {
      emulator.adb(["shell", "cmd", "uimode", "night", mode === "dark" ? "yes" : "no"]);
      await sleep(1500);
      for (const screen of list) {
        const name = `${screen.name}-${mode}.png`;
        const takes = await takeSame(
          async () => [
            await shoot(emulator, reference, appUri(reference, screen.query, referenceTheme)),
            await shoot(emulator, library, appUri(library, screen.query, libraryTheme)),
          ],
          (found) =>
            console.log(`  ${label}: ${name} differs in ${describeDifference(found)}; taken again`),
        );
        drawn.set(name, takes.pair[1]);
        if (takes.same) continue;
        differ++;
        const where = join(out, label.replaceAll(/\W+/g, "-"));
        await mkdir(where, { recursive: true });
        for (const [side, pictures] of [
          ["reference", takes.reference],
          ["library", takes.library],
        ] as const) {
          for (const [index, picture] of pictures.entries()) {
            const suffix = index === pictures.length - 1 ? "" : `-take${index + 1}`;
            await writeFile(
              join(where, `${side}-${name.replace(/\.png$/, "")}${suffix}.png`),
              picture,
            );
          }
        }
        const found = difference(decodePng(takes.pair[0]), decodePng(takes.pair[1]));
        console.log(`  ${label}: ${name} differs in ${describeDifference(found)}`);
      }
    }
    differences += differ;
    console.log(`${label}: ${list.length * 2} screens compared, ${differ} differ`);
    return drawn;
  }

  /**
   * Fails the run when the custom theme changed none of an app's screens. Without the default
   * theme's pictures from this run, it draws the app with the default theme in the mode the
   * emulator is left in, screen after screen, until one differs from the custom theme's.
   */
  async function checkThemed(
    emulator: Emulator,
    label: string,
    app: App,
    list: { name: string; query: string }[],
    branded: Map<string, Buffer>,
    plain: Map<string, Buffer> | undefined,
  ) {
    if (plain) {
      const same = [...plain].filter(([name, picture]) => branded.get(name)?.equals(picture));
      console.log(
        `${label}: the custom theme changes ${plain.size - same.length} of ${plain.size} screens`,
      );
      if (same.length < plain.size) return;
    } else {
      const mode = "dark";
      emulator.adb(["shell", "cmd", "uimode", "night", "yes"]);
      await sleep(1500);
      for (const screen of list) {
        const picture = await shoot(emulator, app, appUri(app, screen.query, "default"));
        if (!picture.equals(branded.get(`${screen.name}-${mode}.png`) ?? Buffer.alloc(0))) {
          console.log(`${label}: the custom theme changes ${screen.name}-${mode}.png`);
          return;
        }
      }
    }
    differences++;
    console.log(`  ${label}: the custom theme changed nothing`);
  }

  const emulator = await timedAsync("emulator.boot", () =>
    startEmulator(work, join(work, "emulator.log")),
  );
  try {
    const installed = new Set<string>();
    for (const consumer of consumers) {
      for (const theme of themes) {
        const apk = apkPath(options.artifacts, consumer, theme);
        if (installed.has(apk)) continue;
        emulator.adb(["install", "-r", "-t", apk]);
        installed.add(apk);
      }
    }
    const drawn = new Map(
      consumers.map((consumer) => [consumer.id, new Map<Theme, Map<string, Buffer>>()]),
    );
    for (const theme of themes) {
      if (reference)
        emulator.adb(["install", "-r", "-t", apkPath(options.artifacts, reference, theme)]);
      for (const consumer of consumers) {
        const source = consumer.referenceUri
          ? { ...consumer.app, uri: consumer.referenceUri }
          : reference?.app;
        assert.ok(source, `${consumer.id}: missing reference`);
        const pictures = await timedAsync(`compare.${consumer.id}.${theme}`, () =>
          compareApps(
            emulator,
            `${consumer.label}, ${theme} theme`,
            [source, consumer.referenceUri ? theme : "default", consumer.app, theme],
            list,
          ),
        );
        drawn.get(consumer.id)?.set(theme, pictures);
      }
    }
    for (const consumer of consumers) {
      const pictures = drawn.get(consumer.id);
      const branded = pictures?.get("brand");
      if (branded)
        await checkThemed(
          emulator,
          consumer.label,
          consumer.app,
          list,
          branded,
          pictures?.get("default"),
        );
    }
  } finally {
    emulator.stop();
  }
  console.log(
    differences === 0
      ? `Android consumers ${options.apps.join(", ")}: every requested screen and theme matches the independent source reference.`
      : `${differences} screens differ. Both sides of each are in ${out}.`,
  );
  return differences;
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      artifacts: { type: "string" },
      app: { type: "string", multiple: true },
      theme: { type: "string", multiple: true },
      screen: { type: "string", multiple: true },
      full: { type: "boolean", default: false },
      out: { type: "string" },
    },
  });
  assert.ok(values.artifacts, "--artifacts must name the downloaded Android artifacts");
  assert.ok(values.app?.length, "--app must select at least one consumer");
  assert.ok(
    values.app.every((id) => ANDROID_ROLES.includes(id as ConsumerRole) && id !== "reference"),
  );
  const artifacts = resolve(values.artifacts);
  const differences = await timedAsync("android.compare", () =>
    compareAndroid({
      artifacts,
      apps: values.app as ConsumerRole[],
      themes: values.theme as Theme[] | undefined,
      screen: values.screen,
      full: values.full,
      out: values.out,
    }),
  );
  process.exitCode = differences === 0 ? 0 : 1;
}
