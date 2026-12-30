// The Compose library's external consumer check: what must pass before the library joins a
// release (docs/library.md, L2).
//
//   node maven/consumer.ts [--platforms desktop,android,ios] [--theme default|brand]
//                          [--part library|pictures] [--skip-build] [--xds <binary>] [--full]
//
// It builds the library into a Maven repository directory with build.ts, then consumes it from
// new Gradle projects outside this repository, which have nothing of xds's but the dependency on
// io.github.kjmin-dev:xds-ui from that directory:
//
// - desktop: a Compose desktop app that draws every page and overlay of the design preview off
//   screen, with the same program a scaffolded project runs as `./gradlew :ui:renderPreview`;
// - android: an Android app that shows the design preview the way a scaffolded project's Android
//   app does, opened at each section, on an emulator that this run makes and deletes;
// - ios (macOS only): a Kotlin Multiplatform module that puts the design preview in a
//   UIViewController, as a scaffolded project's `shared` module does for its Xcode app, linked
//   into a framework for the simulator and for devices. It shows the iOS artifacts resolve and
//   link; it draws nothing.
//
// Each picture is compared, pixel for pixel, with the scaffolded project's: the project that
// `xds create` makes from this repository under the name `xds`, as the library is named, in both
// color modes. Once with the default theme, and once with a custom theme (npm/web/consumer/
// brand.json, which the web library's check uses too): the library's apps apply it with the value
// `xds export-theme --format compose` writes, and the scaffolded project with its token build.
//
// `--xds <binary>` names the CLI to scaffold and export with; by default it is built from this
// repository. Android needs the Android SDK at $ANDROID_HOME with a system image installed.
//
// `--theme default` or `--theme brand` narrows a run to one of the themes; by default it checks
// both. Most of a whole run on Android is the emulator's pictures, so the release workflow checks
// each theme there in a job of its own, at the same time. A run that checks the custom theme
// without the default one draws the library's app with the default theme as well, until a
// picture differs, so it still fails when the theme changes nothing.
//
// `--part` narrows a run on the desktop to half of it: `library` builds every artifact and compiles
// the ejected copies against them, and `pictures` builds what a desktop app takes and draws and
// compares the pictures. CI runs the two on machines of their own, as Gradle and Kotlin fill one.

import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs, promisify } from "node:util";
import { releaseVersion } from "../npm/release-version.ts";
import { emitKotlin } from "../tools/design-build/src/emit.ts";
import { loadIcons } from "../tools/design-build/src/icons.ts";
import { loadLanguages } from "../tools/design-build/src/languages.ts";
import { loadLocales } from "../tools/design-build/src/locales.ts";
import { readContract, themeModel } from "../tools/design-build/src/theme-contract.ts";
import { lanes, runGradleBeside } from "./beside.ts";
import {
  ARTIFACT,
  GROUP,
  gradlew,
  prepareLibrary,
  root,
  run,
  scaffold,
  xdsBinary,
} from "./build.ts";
import { type Emulator, startEmulator, type Takes, takeSame } from "./emulator.ts";
import { decodePng, describeDifference, difference, isBlank } from "./png.ts";

type Platform = "desktop" | "android" | "ios";
type Theme = "default" | "brand";
const THEMES: Theme[] = ["default", "brand"];
type Part = "library" | "pictures";
const PARTS: Part[] = ["library", "pictures"];

const { values: options } = parseArgs({
  options: {
    platforms: {
      type: "string",
      default: process.platform === "darwin" ? "desktop,android,ios" : "desktop,android",
    },
    "skip-build": { type: "boolean", default: false },
    xds: { type: "string" },
    theme: { type: "string", multiple: true },
    part: { type: "string" },
    quick: { type: "boolean", default: false },
    full: { type: "boolean", default: false },
  },
});
const smoke = !options.full;
const SMOKE_ANDROID_SCREENS = ["colors", "buttons", "controls", "navigation-sheet"];
const platforms = options.platforms.split(",") as Platform[];
const unknownThemes = (options.theme ?? []).filter(
  (theme) => !(THEMES as string[]).includes(theme),
);
if (unknownThemes.length > 0) {
  throw new Error(`--theme takes ${THEMES.join(" or ")}, not ${unknownThemes.join(", ")}`);
}
const themes = THEMES.filter((theme) => !options.theme || options.theme.includes(theme));
if (options.part && !(PARTS as string[]).includes(options.part)) {
  throw new Error(`--part takes ${PARTS.join(" or ")}, not ${options.part}`);
}
const checks = (part: Part) => !options.part || options.part === part;
const desktop = platforms.includes("desktop");
const drawsDesktop = desktop && checks("pictures");
const work = join(tmpdir(), "xds-maven-consumer");
const out = join(tmpdir(), "xds-maven-consumer-compare");
const dist = join(root, "maven/dist");
const themeFile = join(root, "npm/web/consumer/brand.json");
const variantsFile = join(root, "npm/web/consumer/variants.json");

// ----------------------------------------------------------------------------- the projects

/** What every consumer project shares: the scaffold's Gradle wrapper and version catalog. */
async function gradleProject(dir: string, reference: string, name: string, repository: string) {
  await rm(dir, { recursive: true, force: true });
  await mkdir(join(dir, "gradle"), { recursive: true });
  for (const file of ["gradlew", "gradlew.bat"])
    await copyFile(join(reference, file), join(dir, file));
  await cp(join(reference, "gradle/wrapper"), join(dir, "gradle/wrapper"), { recursive: true });
  await copyFile(
    join(reference, "gradle/libs.versions.toml"),
    join(dir, "gradle/libs.versions.toml"),
  );
  await writeFile(
    join(dir, "gradle.properties"),
    [
      "org.gradle.jvmargs=-Xmx4096M -Dfile.encoding=UTF-8",
      // Reuse the local Gradle build cache (~/.gradle/caches/build-cache-1) across consumer runs
      // and worktrees, matching kotlin/gradle.properties.
      "org.gradle.caching=true",
      "kotlin.code.style=official",
      "android.useAndroidX=true",
      "android.nonTransitiveRClass=true",
      "",
    ].join("\n"),
  );
  const google = `google {
            mavenContent {
                includeGroupAndSubgroups("androidx")
                includeGroupAndSubgroups("com.android")
                includeGroupAndSubgroups("com.google")
            }
        }`;
  await writeFile(
    join(dir, "settings.gradle.kts"),
    `rootProject.name = "${name}"

pluginManagement {
    repositories {
        ${google}
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositories {
        // The library as maven/build.ts wrote it, as Maven Central will serve it.
        maven {
            url = uri("${repository}")
            mavenContent { includeGroup("${GROUP}") }
        }
        ${google}
        mavenCentral()
    }
}
`,
  );
}

/** The custom theme as the library's apps take it: the Kotlin value `xds export-theme` writes. */
function exportTheme(xds: string, file: string) {
  // Run outside any project, so it is written for the published library's types.
  run(
    xds,
    [
      "export-theme",
      themeFile,
      "--name",
      "brand",
      "--format",
      "compose",
      "--package",
      "xds.consumer",
      "--out",
      file,
    ],
    work,
  );
}

/** Custom visual variants exported against the published Compose library. */
function exportVariants(xds: string, file: string) {
  run(
    xds,
    [
      "export-variants",
      variantsFile,
      "--name",
      "consumer",
      "--format",
      "compose",
      "--package",
      "xds.consumer",
      "--out",
      file,
    ],
    work,
  );
}

/**
 * A desktop app that draws the preview with the scaffold's own renderer. It is the scaffold's
 * RenderPreview.kt, with one change: each theme composable it calls gets the theme to draw with.
 */
async function desktopConsumer(
  xds: string,
  reference: string,
  repository: string,
  version: string,
) {
  const dir = join(work, "desktop");
  await gradleProject(dir, reference, "xds-consumer-desktop", repository);
  await writeFile(
    join(dir, "build.gradle.kts"),
    `plugins {
    alias(libs.plugins.kotlinJvm)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
}

dependencies {
    implementation("${GROUP}:${ARTIFACT}:${version}")
    implementation(compose.desktop.currentOs)
    // The renderer sets up the image loader the library draws pictures with.
    implementation(libs.coil.compose)
}

tasks.register<JavaExec>("renderPreview") {
    classpath = sourceSets["main"].runtimeClasspath
    mainClass = "xds.ui.RenderPreviewKt"
    val out = providers.gradleProperty("out")
    val captures = providers.gradleProperty("captures")
    argumentProviders.add { listOf(out.get()) + if (captures.isPresent) listOf("--captures") else emptyList() }
    systemProperty("xds.consumer.theme", providers.gradleProperty("theme").getOrElse("default"))
    systemProperty("java.awt.headless", "true")
}
`,
  );
  const sources = join(dir, "src/main/kotlin");
  await mkdir(join(sources, "xds/ui"), { recursive: true });
  await mkdir(join(sources, "xds/consumer"), { recursive: true });
  const renderer = await readFile(
    join(reference, "ui/src/jvmTest/kotlin/xds/ui/RenderPreview.kt"),
    "utf8",
  );
  let themed = 0;
  const given = renderer.replace(/XdsTheme\(mode, ([\w.]+)\)/g, (_, input: string) => {
    themed++;
    return `XdsTheme(mode, ${input}, consumerTheme)`;
  });
  if (themed === 0 || /XdsTheme\((?!mode, [\w.]+, consumerTheme\))/.test(given)) {
    throw new Error(
      "RenderPreview.kt calls XdsTheme in a way this check does not know how to give a theme to",
    );
  }
  await writeFile(join(sources, "xds/ui/RenderPreview.kt"), given);
  await writeFile(
    join(sources, "xds/ui/ConsumerTheme.kt"),
    `package xds.ui

import xds.consumer.BrandTheme
import xds.tokens.DefaultTheme
import xds.tokens.Theme

/** The theme the pictures are drawn with: the library's own, or the custom one the check gives. */
val consumerTheme: Theme = if (System.getProperty("xds.consumer.theme") == "brand") BrandTheme else DefaultTheme
`,
  );
  exportTheme(xds, join(sources, "xds/consumer/BrandTheme.kt"));
  exportVariants(xds, join(sources, "xds/consumer/ConsumerVariants.kt"));
  await writeFile(
    join(sources, "xds/consumer/CustomVariantsSmoke.kt"),
    `package xds.consumer

import androidx.compose.runtime.Composable
import xds.tokens.IconName
import xds.ui.Badge
import xds.ui.BadgeDefaults
import xds.ui.Banner
import xds.ui.BannerDefaults
import xds.ui.Button
import xds.ui.ButtonDefaults
import xds.ui.Card
import xds.ui.CardDefaults
import xds.ui.Chip
import xds.ui.ChipDefaults
import xds.ui.ComponentDefaults
import xds.ui.Defaults
import xds.ui.DesignPreview
import xds.ui.IconButton
import xds.ui.Labels
import xds.ui.Text
import xds.ui.TextDefaults

@Composable
fun CustomVariantsSmoke() {
    Labels(locale = "ar-SA", applyDirection = true) {
        Defaults(
            ComponentDefaults(
                button = ButtonDefaults(variant = ConsumerVariants.Promotion),
                badge = BadgeDefaults(tone = ConsumerVariants.BetaBadge),
                banner = BannerDefaults(tone = ConsumerVariants.AnnouncementBanner),
                card = CardDefaults(variant = ConsumerVariants.FeaturedCard),
                chip = ChipDefaults(variant = ConsumerVariants.FilterAccentChip),
                text = TextDefaults(style = ConsumerVariants.EyebrowText),
            ),
        ) {
            Button("Upgrade", onClick = {}, variant = ConsumerVariants.Promotion)
            IconButton(
                icon = IconName.Trash,
                label = "Delete",
                onClick = {},
                variant = ConsumerVariants.GhostDanger,
            )
            Badge("Beta", tone = ConsumerVariants.BetaBadge)
            Banner("Release 1.4", tone = ConsumerVariants.AnnouncementBanner)
            Card(title = "Featured", variant = ConsumerVariants.FeaturedCard) {
                Text("Featured content")
            }
            Chip(label = "Accent", selected = true, onClick = {}, variant = ConsumerVariants.FilterAccentChip)
            Text("Eyebrow", style = ConsumerVariants.EyebrowText)
            check(ConsumerVariants.cardVariants.size == 1)
            check(ConsumerVariants.chipVariants.size == 1)
            DesignPreview(
                onBack = {},
                extraButtonVariants = ConsumerVariants.buttonVariants,
                locale = "ar-SA",
            )
        }
    }
}
`,
  );
  return dir;
}

/** An Android app that shows the preview as the scaffolded project's Android app does. */
async function androidConsumer(
  xds: string,
  reference: string,
  repository: string,
  version: string,
) {
  const dir = join(work, "android");
  await gradleProject(dir, reference, "xds-consumer-android", repository);
  await writeFile(
    join(dir, "settings.gradle.kts"),
    `${await readFile(join(dir, "settings.gradle.kts"), "utf8")}\ninclude(":app")\n`,
  );
  const app = join(dir, "app");
  await mkdir(join(app, "src/main/kotlin/xds/consumer"), { recursive: true });
  // As the scaffolded Android app is built, with the library in place of the project's modules.
  await writeFile(
    join(app, "build.gradle.kts"),
    `import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.composeCompiler)
}

dependencies {
    implementation("${GROUP}:${ARTIFACT}:${version}")
    implementation(libs.androidx.activity.compose)
    coreLibraryDesugaring(libs.desugar.jdk.libs)
}

android {
    namespace = "xds.consumer"
    compileSdk = libs.versions.android.compileSdk.get().toInt()

    defaultConfig {
        applicationId = "xds.consumer"
        minSdk = libs.versions.android.minSdk.get().toInt()
        targetSdk = libs.versions.android.targetSdk.get().toInt()
        versionCode = 1
        versionName = "1.0"
    }
    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
        isCoreLibraryDesugaringEnabled = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_11
    }
}
`,
  );
  await writeFile(
    join(app, "src/main/AndroidManifest.xml"),
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />

    <application
        android:allowBackup="true"
        android:label="xds consumer"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Material.Light.NoActionBar">
        <activity
            android:name="xds.consumer.MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />

                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
`,
  );
  await writeFile(
    join(app, "src/main/kotlin/xds/consumer/MainActivity.kt"),
    `package xds.consumer

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import xds.tokens.DefaultTheme
import xds.ui.DesignPreview
import xds.ui.XdsTheme

/** The design preview, opened as the scaffolded app opens it, with the theme the check gives. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val theme = if (intent.getStringExtra("theme") == "brand") BrandTheme else DefaultTheme
        setContent {
            XdsTheme(theme = theme) {
                DesignPreview(
                    section = intent.getStringExtra("section"),
                    glass = intent.getStringExtra("glass"),
                    autoscroll = false,
                    sheet = intent.getBooleanExtra("sheet", false),
                    onBack = {},
                )
            }
        }
    }
}
`,
  );
  exportTheme(xds, join(app, "src/main/kotlin/xds/consumer/BrandTheme.kt"));
  return dir;
}

/**
 * A Kotlin Multiplatform module for iOS that shows the design preview with the theme a launch
 * argument names, as a scaffolded project's `shared` module does for its Xcode app.
 */
async function iosConsumer(xds: string, reference: string, repository: string, version: string) {
  const dir = join(work, "ios");
  await gradleProject(dir, reference, "xds-consumer-ios", repository);
  await writeFile(
    join(dir, "build.gradle.kts"),
    `plugins {
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
}

kotlin {
    listOf(iosArm64(), iosSimulatorArm64()).forEach { target ->
        target.binaries.framework {
            baseName = "Consumer"
            isStatic = true
        }
    }
    sourceSets {
        commonMain.dependencies {
            implementation("${GROUP}:${ARTIFACT}:${version}")
        }
    }
}
`,
  );
  const sources = join(dir, "src/iosMain/kotlin/xds/consumer");
  await mkdir(sources, { recursive: true });
  await writeFile(
    join(sources, "MainViewController.kt"),
    `package xds.consumer

import androidx.compose.ui.window.ComposeUIViewController
import platform.Foundation.NSProcessInfo
import xds.tokens.DefaultTheme
import xds.ui.DesignPreview
import xds.ui.XdsTheme

/** What a Swift app would put on screen: the design preview, with the theme it is given. */
fun MainViewController() = ComposeUIViewController {
    val args = NSProcessInfo.processInfo.arguments.filterIsInstance<String>()
    XdsTheme(theme = if ("--brand" in args) BrandTheme else DefaultTheme) {
        DesignPreview(onBack = {})
    }
}
`,
  );
  exportTheme(xds, join(sources, "BrandTheme.kt"));
  return dir;
}

// ----------------------------------------------------------------------------- comparing

let differences = 0;

/** Compares two sets of pictures by name; a picture that differs is kept, both sides of it. */
async function compare(
  label: string,
  scaffolded: Map<string, Buffer>,
  library: Map<string, Buffer>,
) {
  const where = join(out, label.replaceAll(/\W+/g, "-"));
  let differ = 0;
  for (const [name, picture] of scaffolded) {
    const other = library.get(name);
    if (other?.equals(picture)) continue;
    // The same pixels may be encoded differently; only the pixels count.
    const found = other && difference(decodePng(picture), decodePng(other));
    if (found?.pixels === 0) continue;
    differ++;
    await mkdir(where, { recursive: true });
    await writeFile(join(where, `scaffold-${name}`), picture);
    if (other) await writeFile(join(where, `library-${name}`), other);
    const how = !other ? "is missing" : `differs in ${describeDifference(found)}`;
    console.log(`  ${label}: ${name} ${how}`);
  }
  for (const name of library.keys()) {
    if (!scaffolded.has(name)) {
      differ++;
      console.log(`  ${label}: ${name} is drawn by the library only`);
    }
  }
  differences += differ;
  console.log(`${label}: ${scaffolded.size} pictures compared, ${differ} differ`);
}

/**
 * Fails the run when the custom theme changed none of the library's pictures: the comparison
 * would then show only that both sides ignore it.
 */
function checkThemed(label: string, branded: Map<string, Buffer>, plain: Map<string, Buffer>) {
  const same = [...plain].filter(([name, picture]) => branded.get(name)?.equals(picture));
  console.log(
    `${label}: the custom theme changes ${plain.size - same.length} of ${plain.size} pictures`,
  );
  if (same.length === plain.size) {
    differences++;
    console.log(`  ${label}: the custom theme changed nothing`);
  }
}

async function pictures(dir: string): Promise<Map<string, Buffer>> {
  const found = new Map<string, Buffer>();
  for (const name of (await readdir(dir)).filter((file) => file.endsWith(".png")).sort()) {
    found.set(name, await readFile(join(dir, name)));
  }
  return found;
}

// ----------------------------------------------------------------------------- Android

/**
 * Each screen the Android pictures show: the preview opened at each section, as `section`
 * opens it in the scaffolded app, the sheet open over the navigation section, and the glass
 * section in both of its tiers.
 */
async function androidScreens(reference: string): Promise<{ name: string; extras: string[] }[]> {
  const preview = await readFile(
    join(reference, "ui/src/commonMain/kotlin/xds/ui/DesignPreview.kt"),
    "utf8",
  );
  const keys = [...preview.matchAll(/^ {20}"([a-z-]+)" to \{/gm)].map((match) => match[1] ?? "");
  if (keys.length < 10)
    throw new Error("DesignPreview.kt lists its sections in a way this check does not read");
  const all = [
    ...keys.map((key) => ({ name: key, extras: ["--es", "section", key] })),
    {
      name: "navigation-sheet",
      extras: ["--es", "section", "navigation", "--ez", "sheet", "true"],
    },
    { name: "glass-solid", extras: ["--es", "section", "glass", "--es", "glass", "solid"] },
  ];
  if (!smoke) return all;
  return SMOKE_ANDROID_SCREENS.map((name) => {
    const found = all.find((entry) => entry.name === name);
    if (!found) throw new Error(`DesignPreview.kt has no "${name}" smoke screen`);
    return found;
  });
}

/**
 * Opens a screen afresh and waits until it stops changing: two pictures in a row the same. A
 * picture's decoding and the first frames of a sheet land a moment after the app starts.
 */
async function shoot(emulator: Emulator, component: string, extras: string[]): Promise<Buffer> {
  const [app = component, activity = component] = component.split("/");
  emulator.adb(["shell", "am", "force-stop", app]);
  try {
    // Waits for the launch to finish. Now and then the system takes too long to report it and
    // the command fails although the app starts; what follows waits for the screen anyway.
    emulator.adb(["shell", "am", "start", "-W", "-n", component, ...extras]);
  } catch {
    console.log(`  ${component} ${extras.join(" ")}: the launch was not reported`);
  }
  // A picture counts once the activity's window has the focus, the system's splash window for
  // the app is gone, the screen shows more than one color, and the status bar is demo mode's.
  // The splash, or a blank screen between the old process and the new one's first frame, would
  // match the same screen of the other app and hide a difference; the real status bar's clock
  // and signal change between one picture and the next.
  const ready = (picture: Buffer) => {
    if (isBlank(decodePng(picture))) return false;
    const windows = emulator.adb(["shell", "dumpsys", "window"]).toString();
    return (
      !windows.includes(`Splash Screen ${app}`) &&
      (windows.match(/mCurrentFocus=.*/)?.[0].includes(activity) ?? false)
    );
  };
  await sleep(1500);
  let last = emulator.screenshot();
  for (let tries = 0; tries < 30; tries++) {
    await sleep(700);
    const next = emulator.screenshot();
    if (next.equals(last) && ready(next) && (await emulator.demoMode())) return next;
    last = next;
  }
  throw new Error(`${component} ${extras.join(" ")} did not settle on a drawn screen`);
}

const SCAFFOLD_APP = "com.example.xds/xds.app.MainActivity";
const LIBRARY_APP = "xds.consumer/xds.consumer.MainActivity";

/**
 * Each screen of the scaffolded app with the theme its build was given, and the same screen of
 * the library's app told to take that theme, one right after the other, until a picture of the
 * one is the same as a picture of the other (`takeSame`), three times each at most: a picture
 * that the app decodes while the screen is drawn can land a frame apart from one launch to the
 * next. Every picture of a screen that never matched is kept, beside the pair `compare` keeps.
 */
async function androidPictures(
  emulator: Emulator,
  theme: Theme,
  screens: { name: string; extras: string[] }[],
): Promise<{ scaffolded: Map<string, Buffer>; library: Map<string, Buffer> }> {
  const scaffolded = new Map<string, Buffer>();
  const library = new Map<string, Buffer>();
  for (const mode of ["light", "dark"]) {
    emulator.adb(["shell", "cmd", "uimode", "night", mode === "dark" ? "yes" : "no"]);
    await sleep(1500);
    for (const screen of screens) {
      const name = `${screen.name}-${mode}.png`;
      const label = `android, ${theme} theme`;
      const takes = await takeSame(
        async () => [
          await shoot(emulator, SCAFFOLD_APP, screen.extras),
          await shoot(emulator, LIBRARY_APP, [...screen.extras, "--es", "theme", theme]),
        ],
        (found) =>
          console.log(`  ${label}: ${name} differs in ${describeDifference(found)}; taken again`),
      );
      scaffolded.set(name, takes.pair[0]);
      library.set(name, takes.pair[1]);
      if (!takes.same) await keepTakes(label, name, takes);
    }
  }
  return { scaffolded, library };
}

/** Keeps the pictures of a screen that `compare` does not: each but the last of each app. */
async function keepTakes(label: string, name: string, takes: Takes) {
  const where = join(out, label.replaceAll(/\W+/g, "-"));
  await mkdir(where, { recursive: true });
  for (const [side, pictures] of [
    ["scaffold", takes.reference],
    ["library", takes.library],
  ] as const) {
    for (const [index, picture] of pictures.slice(0, -1).entries()) {
      await writeFile(
        join(where, `${side}-${name.replace(/\.png$/, "")}-take${index + 1}.png`),
        picture,
      );
    }
  }
}

/**
 * The library's app with the default theme, screen after screen in the mode the emulator is
 * left in, until one differs from the custom theme's: a run that checks the custom theme alone
 * has no pictures of the default one to hold its pictures against.
 */
async function checkThemedOnAndroid(
  emulator: Emulator,
  screens: { name: string; extras: string[] }[],
  branded: Map<string, Buffer>,
) {
  for (const screen of screens) {
    const name = `${screen.name}-dark.png`;
    const picture = await shoot(emulator, LIBRARY_APP, [
      ...screen.extras,
      "--es",
      "theme",
      "default",
    ]);
    if (!picture.equals(branded.get(name) ?? Buffer.alloc(0))) {
      console.log(`android: the custom theme changes ${name}`);
      return;
    }
  }
  differences++;
  console.log("  android: the custom theme changed nothing");
}

// ----------------------------------------------------------------------------- the run

const version = await releaseVersion(root);
const xds = xdsBinary(options.xds);
const library = options["skip-build"] ? undefined : await prepareLibrary(dist, xds);
const repository = library?.repository ?? join(dist, "repository");
await rm(work, { recursive: true, force: true });
await rm(out, { recursive: true, force: true });
await mkdir(work, { recursive: true });

// The scaffolded project, named as the library is, and the custom theme as its token build
// writes it.
const project = join(work, "scaffold");
await scaffold(xds, project);
const reference = join(project, "kotlin");
const tokensFile = join(reference, "ui/src/commonMain/kotlin/xds/tokens/Tokens.kt");
const defaultTokens = await readFile(tokensFile, "utf8");
const contract = await readContract(project);
const brandModel = await themeModel(
  project,
  JSON.parse(await readFile(themeFile, "utf8")),
  contract,
);
brandModel.icons = await loadIcons(join(project, "design/icons"));
brandModel.locales = await loadLocales(project);
brandModel.languages = await loadLanguages(project);
const brandTokens = emitKotlin(brandModel, "xds.tokens");

// The builds before the emulator starts leave no Gradle daemon behind, nor the Kotlin daemon,
// which stops once no Gradle daemon is left to use it: kept, both hold gigabytes the emulator
// then lacks. On CI's runners the 100 pictures of both themes took 20 to 23 minutes with them,
// and 16 to 18.5 without (#91).
const daemon = platforms.includes("android") ? ["--no-daemon"] : [];

// Kotlin's compiler and Gradle's daemon take several gigabytes and every core for each project, so
// two builds on one of CI's runners take longer than one after the other. The pictures alone are the
// exception: much of their builds is one thread drawing.
const beside = lanes(options.part === "pictures" ? 2 : 1);
const gradle = (dir: string, args: string[]) =>
  beside(() =>
    runGradleBeside(gradlew(dir), [...args, ...daemon, "--console=plain", "--quiet"], dir),
  );

// What a desktop app takes of the library comes first, for the checks that wait for it.
const forDesktop = library ? beside(() => library.publish("desktop")) : Promise.resolve();
const needsAll = checks("library") || platforms.some((platform) => platform !== "desktop");
const published = forDesktop.then(async () => {
  if (library && needsAll) await beside(() => library.publish("rest"));
});

// What the scaffolded project draws, with each theme this run checks.
const scaffolded = {
  desktop: new Map<Theme, Map<string, Buffer>>(),
  android: new Map<Theme, string>(),
};
async function drawScaffold(theme: Theme) {
  await writeFile(tokensFile, theme === "brand" ? brandTokens : defaultTokens);
  const scaffoldPreviewDir = join(work, `scaffold-desktop-${theme}`);
  const tasks = [];
  if (drawsDesktop) {
    await rm(scaffoldPreviewDir, { recursive: true, force: true });
    await mkdir(scaffoldPreviewDir, { recursive: true });
    tasks.push(":ui:renderPreview", ...(smoke ? [`-Pcaptures=${scaffoldPreviewDir}`] : []));
  }
  if (platforms.includes("android")) tasks.push(":androidApp:assembleDebug");
  if (tasks.length > 0) await gradle(reference, tasks);
  if (drawsDesktop) {
    scaffolded.desktop.set(
      theme,
      await pictures(smoke ? scaffoldPreviewDir : join(reference, "build/preview")),
    );
  }
  if (platforms.includes("android")) {
    const apk = join(work, `scaffold-${theme}.apk`);
    await copyFile(join(reference, "androidApp/build/outputs/apk/debug/androidApp-debug.apk"), apk);
    scaffolded.android.set(theme, apk);
  }
}
/** One theme after the other: both are builds of the one scaffolded project. */
async function drawScaffolds() {
  for (const theme of themes) await drawScaffold(theme);
  await writeFile(tokensFile, defaultTokens);
}

/**
 * Compiles what `xds eject` copies into an app: each component alone, as an app takes one, and
 * all of them together, in a standalone Compose project depending only on `xds-ui` (no coil or
 * haze).
 */
async function checkEjected(xds: string, reference: string, repository: string, version: string) {
  const dir = join(work, "ejected");
  await gradleProject(dir, reference, "xds-ejected-compose", repository);
  await writeFile(
    join(dir, "build.gradle.kts"),
    `plugins {
    alias(libs.plugins.kotlinJvm)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
}

dependencies {
    implementation("${GROUP}:${ARTIFACT}:${version}")
    implementation(compose.desktop.currentOs)
}
`,
  );
  const listed = JSON.parse(
    execFileSync(xds, ["components", "--client", "kotlin-compose", "--json"], {
      cwd: root,
      encoding: "utf8",
    }),
  ) as { components: { name: string }[] };
  const sets = [...listed.components.map(({ name }) => name), "--all"];
  // Each run of the CLI unpacks the whole template it carries, on one core.
  const ejecting = lanes(availableParallelism());
  const copies = await Promise.all(
    sets.map((set) =>
      ejecting(async () => {
        const slug = `e_${set.replaceAll(/[^A-Za-z0-9]/g, "").toLowerCase()}`;
        const pkg = `xds.consumer.ejected.${slug}`;
        const one = join(work, "ejected-from", slug);
        await rm(one, { recursive: true, force: true });
        await mkdir(one, { recursive: true });
        await promisify(execFile)(
          xds,
          ["eject", set, "--library", "compose", "--package", pkg, "--dir", "out", "--json"],
          { cwd: one },
        );
        const ejectedDir = join(one, "out");
        const files = (await readdir(ejectedDir)).sort();
        const digest = createHash("sha256");
        for (const file of files) {
          digest.update(file);
          digest.update("\0");
          // Hash without the first `package ...` line so shared-file components deduplicate cleanly.
          const text = await readFile(join(ejectedDir, file), "utf8");
          digest.update(text.slice(text.indexOf("\n") + 1));
          digest.update("\0");
        }
        return { slug, ejectedDir, files, key: digest.digest("hex") };
      }),
    ),
  );
  const seen = new Set<string>();
  for (const { slug, ejectedDir, files, key } of copies) {
    if (seen.has(key)) continue;
    seen.add(key);
    const targetDir = join(dir, "src/main/kotlin/xds/consumer/ejected", slug);
    await mkdir(targetDir, { recursive: true });
    for (const file of files) {
      await copyFile(join(ejectedDir, file), join(targetDir, file));
    }
  }
  await forDesktop;
  await gradle(dir, ["compileKotlin"]);
  console.log(`The copies of ${sets.length - 1} components compile, alone and together.`);
}

/** Draws the design preview with the library in a desktop app, with each theme it is asked for. */
async function drawLibrary() {
  const dir = await desktopConsumer(xds, reference, repository, version);
  await forDesktop;
  const drawn = new Map<Theme, Map<string, Buffer>>();
  // A run with the custom theme alone draws the library's default theme too, to be told from it:
  // on the desktop that is one more render of every page.
  for (const theme of THEMES) {
    const pictureDir = join(work, "desktop-pictures", theme);
    await mkdir(pictureDir, { recursive: true });
    await gradle(dir, [
      "renderPreview",
      `-Pout=${pictureDir}`,
      `-Ptheme=${theme}`,
      ...(smoke ? ["-Pcaptures=true"] : []),
    ]);
    drawn.set(theme, await pictures(pictureDir));
    if (!themes.includes("brand")) break;
  }
  return drawn;
}

/** Draws the pictures of the library and of the scaffold, and compares them. */
async function checkPictures() {
  const [drawn] = await Promise.all([drawLibrary(), drawScaffolds()]);
  for (const theme of themes) {
    await compare(
      `desktop, ${theme} theme`,
      scaffolded.desktop.get(theme) ?? new Map(),
      drawn.get(theme) ?? new Map(),
    );
  }
  const branded = drawn.get("brand");
  if (branded) checkThemed("desktop", branded, drawn.get("default") ?? new Map());
}

await Promise.all([
  published,
  drawsDesktop ? checkPictures() : drawScaffolds(),
  desktop && checks("library") && checkEjected(xds, reference, repository, version),
]);

if (platforms.includes("android")) {
  const dir = await androidConsumer(xds, reference, repository, version);
  await gradle(dir, [":app:assembleDebug"]);
  const apk = join(dir, "app/build/outputs/apk/debug/app-debug.apk");
  const screens = await androidScreens(reference);
  const log = join(work, "emulator.log");
  await mkdir(dirname(log), { recursive: true });
  const emulator = await startEmulator(work, log);
  try {
    const drawn = new Map<Theme, Map<string, Buffer>>();
    // Both apps are installed side by side; the scaffolded one is built once per theme.
    emulator.adb(["install", "-r", "-t", apk]);
    for (const theme of themes) {
      emulator.adb(["install", "-r", "-t", scaffolded.android.get(theme) ?? ""]);
      const pictures = await androidPictures(emulator, theme, screens);
      drawn.set(theme, pictures.library);
      await compare(`android, ${theme} theme`, pictures.scaffolded, pictures.library);
    }
    const branded = drawn.get("brand");
    const plain = drawn.get("default");
    if (branded && plain) checkThemed("android", branded, plain);
    else if (branded) await checkThemedOnAndroid(emulator, screens, branded);
  } finally {
    emulator.stop();
  }
}

if (platforms.includes("ios")) {
  const dir = await iosConsumer(xds, reference, repository, version);
  await gradle(dir, ["linkDebugFrameworkIosSimulatorArm64", "linkDebugFrameworkIosArm64"]);
  console.log("ios: the frameworks for the simulator and for devices link against the library");
}

const drawn = platforms.filter((platform) => platform !== "ios");
const drawnWith =
  themes.length === 2
    ? "the default theme and a custom one"
    : themes[0] === "brand"
      ? "a custom theme"
      : "the default theme";
const passed = [
  drawn.length > 0
    ? `draws the design preview as the scaffolded project does on ${drawn.join(" and ")}, with ${drawnWith}`
    : "",
  platforms.includes("ios") ? "links into iOS frameworks" : "",
].filter(Boolean);
console.log(
  differences === 0
    ? `${GROUP}:${ARTIFACT} ${version} ${passed.join(", and ")}.`
    : `${differences} pictures differ. Both sides of each are in ${out}.`,
);
process.exitCode = differences === 0 ? 0 : 1;
