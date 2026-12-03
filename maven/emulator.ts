// An Android emulator made for one run of the consumer check: an AVD in the run's own directory
// (ANDROID_AVD_HOME), so the AVDs in ~/.android/avd are never seen, made from a system image
// already installed, booted without a window, and deleted when the run ends. Every adb command
// names its serial, so a phone that is plugged in is never touched.

import { type ChildProcess, execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { decodePng, type Difference, difference, type Image } from "./png.ts";

const NAME = "xds-maven-consumer";
const ABI = process.arch === "arm64" ? "arm64-v8a" : "x86_64";
/** The kinds of system image that boot to a phone's home screen, most complete first. */
const TAGS = ["google_apis_playstore", "google_apis", "default"];

export function androidHome(): string {
  const home = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
  if (!home || !existsSync(home)) {
    throw new Error("The Android check needs the Android SDK: set ANDROID_HOME to its directory.");
  }
  return home;
}

/** The newest installed phone system image for this machine's processor. */
function systemImage(home: string): string {
  const images = join(home, "system-images");
  const level = (name: string) =>
    name
      .replace(/^android-/, "")
      .split(".")
      .map(Number);
  const found = (existsSync(images) ? readdirSync(images) : [])
    .filter((name) => level(name).every((part) => !Number.isNaN(part)))
    .flatMap((name) =>
      TAGS.filter((tag) => existsSync(join(images, name, tag, ABI, "system.img"))).map((tag) => ({
        name,
        tag,
      })),
    )
    .sort((a, b) => {
      const [x, y] = [level(a.name), level(b.name)];
      return (
        (x[0] ?? 0) - (y[0] ?? 0) ||
        (x[1] ?? 0) - (y[1] ?? 0) ||
        TAGS.indexOf(b.tag) - TAGS.indexOf(a.tag)
      );
    })
    .at(-1);
  if (!found) {
    throw new Error(
      `No Android system image for ${ABI} is installed in ${images}. Install one with:\n` +
        `  sdkmanager "system-images;android-36;google_apis;${ABI}"`,
    );
  }
  return `system-images;${found.name};${found.tag};${ABI}`;
}

/** A console port for the emulator: it takes that one and the next, and its serial names it. */
async function freePort(): Promise<number> {
  const free = (port: number) =>
    new Promise<boolean>((resolve) => {
      const server = createServer();
      server.once("error", () => resolve(false));
      server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
    });
  for (let port = 5554; port <= 5682; port += 2) {
    if ((await free(port)) && (await free(port + 1))) return port;
  }
  throw new Error("No free emulator port between 5554 and 5683");
}

export type Emulator = {
  /** Runs `adb -s <serial> <args>` and returns what it printed. */
  adb(args: string[]): Buffer;
  /** The screen as a PNG. */
  screenshot(): Buffer;
  /**
   * Whether System UI is in demo mode, as the emulator was set up; when it is not, it is asked to
   * enter it again, and the answer is false: a picture taken before then shows the real clock.
   */
  demoMode(): Promise<boolean>;
  stop(): void;
};

/** Makes the emulator, boots it, and readies it for pictures that do not change on their own. */
export async function startEmulator(work: string, log: string): Promise<Emulator> {
  const home = androidHome();
  const image = systemImage(home);
  const avdHome = join(work, "avd");
  const env = {
    ...process.env,
    ANDROID_HOME: home,
    ANDROID_SDK_ROOT: home,
    ANDROID_AVD_HOME: avdHome,
  };
  const avdmanager = join(home, "cmdline-tools/latest/bin/avdmanager");
  const adbPath = join(home, "platform-tools/adb");

  // The newest Pixel the tools know without a Pro or a Fold: a common phone's screen.
  const definitions = execFileSync(avdmanager, ["list", "device", "-c"], { env, encoding: "utf8" })
    .split("\n")
    .map((id) => id.trim());
  const number = (id: string) => Number(/^pixel_(\d+)$/.exec(id)?.[1] ?? Number.NaN);
  const definition = definitions
    .filter((id) => !Number.isNaN(number(id)))
    .sort((a, b) => number(a) - number(b))
    .at(-1);
  if (!definition) throw new Error("avdmanager knows no Pixel device definition");
  console.log(`  emulator: ${definition}, ${image}`);

  rmSync(avdHome, { recursive: true, force: true });
  // avdmanager writes to ~/.android/avd when ANDROID_AVD_HOME names no directory.
  mkdirSync(avdHome, { recursive: true });
  execFileSync(
    avdmanager,
    ["create", "avd", "--name", NAME, "--package", image, "--device", definition],
    {
      env,
      // It asks whether to make a custom hardware profile.
      input: "no\n",
      stdio: ["pipe", openSync(log, "a"), openSync(log, "a")],
    },
  );
  const port = await freePort();
  const serial = `emulator-${port}`;
  // No snapshot: each run boots the same fresh system, and nothing is saved when it stops.
  const emulator: ChildProcess = spawn(
    join(home, "emulator/emulator"),
    [
      "-avd",
      NAME,
      "-port",
      String(port),
      "-no-window",
      "-no-audio",
      "-no-boot-anim",
      "-no-snapshot",
      // Room for two apps in turn and the system, so that neither waits on the other.
      "-memory",
      "4096",
      "-cores",
      "4",
      "-gpu",
      "swiftshader_indirect",
    ],
    { env, stdio: ["ignore", openSync(log, "a"), openSync(log, "a")] },
  );
  const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  // Booted, and its system services answer: under memory pressure the system server can start
  // again after the boot is reported, and while it does, `am` and `dumpsys` find no service.
  const ready = () =>
    spawnSync(adbPath, ["-s", serial, "shell", "getprop", "sys.boot_completed"], {
      encoding: "utf8",
    }).stdout.trim() === "1" &&
    ["activity", "window", "package"].every((service) =>
      spawnSync(adbPath, ["-s", serial, "shell", "service", "check", service], {
        encoding: "utf8",
      }).stdout.includes(": found"),
    );
  // Under load the connection to the emulator drops for a moment now and then, or the system
  // server starts again: the command fails without having run. It waits until the device and its
  // services are back, two minutes at most, and runs it again. Every command the check sends may
  // be sent twice.
  const adb = (args: string[]) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return execFileSync(adbPath, ["-s", serial, ...args], {
          maxBuffer: 1 << 28,
          stdio: ["ignore", "pipe", "pipe"],
        });
      } catch (error) {
        if (attempt === 3) throw error;
        spawnSync(adbPath, ["-s", serial, "wait-for-device"], { timeout: 120_000 });
        for (let waited = 0; waited < 120_000 && !ready(); waited += 2000) pause(2000);
      }
    }
  };
  const stop = () => {
    spawnSync(adbPath, ["-s", serial, "emu", "kill"]);
    emulator.kill("SIGKILL");
    spawnSync(avdmanager, ["delete", "avd", "--name", NAME], { env });
    rmSync(avdHome, { recursive: true, force: true });
  };
  process.once("SIGINT", () => {
    stop();
    process.exit(130);
  });

  try {
    const deadline = Date.now() + 600_000;
    for (;;) {
      if (emulator.exitCode !== null) throw new Error(`The emulator quit; see ${log}`);
      if (ready()) break;
      if (Date.now() > deadline)
        throw new Error(`The emulator did not boot in ten minutes; see ${log}`);
      await sleep(2000);
    }
    // The serial names a port, which another emulator could have taken in the meantime.
    const avd = adb(["emu", "avd", "name"]).toString().split(/\r?\n/)[0]?.trim();
    if (avd !== NAME) throw new Error(`${serial} is not this run's emulator (it runs ${avd})`);

    const shell = (command: string) => adb(["shell", ...command.split(" ")]);
    // Animations jump to their end, which is also what the components do when less motion is
    // asked for: a picture taken at any moment shows the same thing.
    for (const scale of [
      "window_animation_scale",
      "transition_animation_scale",
      "animator_duration_scale",
    ]) {
      shell(`settings put global ${scale} 0`);
    }
    shell("svc power stayon true");
    shell("settings put system screen_off_timeout 2147483647");
    shell("wm dismiss-keyguard");
    if (!(await enterDemoMode(adb))) {
      throw new Error("System UI did not enter demo mode: the pictures would show the real clock");
    }
    await sleep(2000);
  } catch (error) {
    stop();
    throw error;
  }
  return {
    adb,
    screenshot: () => adb(["exec-out", "screencap", "-p"]),
    demoMode: async () => {
      if (demoModeState(adb).entered) return true;
      console.log("  emulator: System UI left demo mode; it is asked to enter it again");
      if (!(await enterDemoMode(adb))) throw new Error("System UI did not enter demo mode again");
      return false;
    },
    stop,
  };
}

/** What System UI says of its demo mode. */
function demoModeState(adb: (args: string[]) => Buffer) {
  const state = adb([
    "shell",
    "dumpsys",
    "activity",
    "service",
    "com.android.systemui/.SystemUIService",
    "DemoModeController",
  ]).toString();
  return {
    allowed: state.includes("isDemoModeAllowed=true"),
    entered: state.includes("isInDemoMode=true"),
  };
}

/**
 * Puts System UI in demo mode: the same clock, battery and signal in every picture. Otherwise
 * the status bar shows the time, which can turn to the next minute between the two pictures of
 * a pair, and the emulator's mobile signal, whose strength changes on its own.
 *
 * System UI reads `sysui_demo_allowed` through an observer, a moment after it is written, and
 * drops a command it gets before then; so does System UI that starts again. Each step waits
 * until System UI says it took the one before, and the whole is tried again a few times.
 */
async function enterDemoMode(adb: (args: string[]) => Buffer): Promise<boolean> {
  const broadcast = (command: string) =>
    adb([
      "shell",
      "am",
      "broadcast",
      "-a",
      "com.android.systemui.demo",
      "-e",
      "command",
      ...command.split(" "),
    ]);
  const until = async (test: () => boolean) => {
    for (let waited = 0; waited < 10_000; waited += 250) {
      if (test()) return true;
      await sleep(250);
    }
    return false;
  };
  for (let attempt = 1; attempt <= 3; attempt++) {
    adb(["shell", "settings", "put", "global", "sysui_demo_allowed", "1"]);
    if (!(await until(() => demoModeState(adb).allowed))) continue;
    broadcast("enter");
    if (!(await until(() => demoModeState(adb).entered))) continue;
    for (const command of [
      "clock -e hhmm 0941",
      "battery -e level 100 -e plugged false",
      "network -e wifi show -e level 4 -e fully true",
      "network -e mobile hide",
      "notifications -e visible false",
    ]) {
      broadcast(command);
    }
    return true;
  }
  return false;
}

/** What `takeSame` took of one screen. */
export type Takes = {
  /** The pictures of each app, in the order they were taken. */
  reference: Buffer[];
  library: Buffer[];
  /** A picture of each that are the same, pixel for pixel, or the last of each when none are. */
  pair: [reference: Buffer, library: Buffer];
  same: boolean;
};

/**
 * Takes a screen of two apps, one right after the other, until a picture of the one is the same,
 * pixel for pixel, as any picture of the other, `attempts` times at most. A screen can settle a
 * frame apart from one launch to the next, in either app, so each new picture is held against
 * every picture of the other app, not only the one taken beside it: the check still asks for two
 * pictures that are the same, and three tries give nine pairs instead of three.
 */
export async function takeSame(
  take: () => Promise<[reference: Buffer, library: Buffer]>,
  retaken: (found: Difference | undefined) => void,
  attempts = 3,
): Promise<Takes> {
  const reference: Buffer[] = [];
  const library: Buffer[] = [];
  const decoded = new Map<Buffer, Image>();
  const image = (picture: Buffer) => {
    let found = decoded.get(picture);
    if (!found) {
      found = decodePng(picture);
      decoded.set(picture, found);
    }
    return found;
  };
  // The same pixels may be encoded differently; only the pixels count.
  const same = (a: Buffer, b: Buffer) =>
    a.equals(b) || difference(image(a), image(b))?.pixels === 0;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const [ours, theirs] = await take();
    reference.push(ours);
    library.push(theirs);
    const found = ours.equals(theirs) ? undefined : difference(image(ours), image(theirs));
    if (ours.equals(theirs) || found?.pixels === 0) {
      return { reference, library, pair: [ours, theirs], same: true };
    }
    const earlier = library.find((picture) => picture !== theirs && same(ours, picture));
    if (earlier) return { reference, library, pair: [ours, earlier], same: true };
    const before = reference.find((picture) => picture !== ours && same(picture, theirs));
    if (before) return { reference, library, pair: [before, theirs], same: true };
    if (attempt < attempts) retaken(found);
  }
  return {
    reference,
    library,
    pair: [reference.at(-1) ?? Buffer.alloc(0), library.at(-1) ?? Buffer.alloc(0)],
    same: false,
  };
}
