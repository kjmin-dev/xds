import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { releaseVersion } from "../release-version.ts";
import { buildCliPackages } from "./build.ts";
import { CLI_PACKAGE, CLI_PLATFORMS, hostPlatform } from "./platforms.ts";

const root = resolve(import.meta.dirname, "../..");

test("buildCliPackages packages all five platform targets and @xds/cli under the @xds scope", async () => {
  const work = await mkdtemp(join(tmpdir(), "xds-cli-build-test-"));
  try {
    const binaries = join(work, "binaries");
    const out = join(work, "dist");
    for (const platform of CLI_PLATFORMS) {
      const dir = join(binaries, platform.target);
      await mkdir(dir, { recursive: true });
      const file = platform.os === "win32" ? "xds.exe" : "xds";
      await writeFile(join(dir, file), `mock-${platform.target}\n`);
    }

    const expectedVersion = await releaseVersion(root);
    const result = await buildCliPackages({ binaries, out, requireAll: true });
    assert.equal(result.version, expectedVersion);
    assert.deepEqual(result.missing, []);
    assert.equal(result.built.length, CLI_PLATFORMS.length + 1);

    const cliManifest = JSON.parse(await readFile(join(out, "cli/package.json"), "utf8")) as {
      name: string;
      version: string;
      bin: Record<string, string>;
      optionalDependencies: Record<string, string>;
    };
    assert.equal(cliManifest.name, CLI_PACKAGE);
    assert.equal(cliManifest.version, expectedVersion);
    assert.deepEqual(cliManifest.bin, { xds: "bin/xds.js" });

    const expectedOptional: Record<string, string> = {};
    for (const platform of CLI_PLATFORMS) {
      expectedOptional[platform.packageName] = expectedVersion;
      const pkg = JSON.parse(await readFile(join(out, platform.dir, "package.json"), "utf8")) as {
        name: string;
        version: string;
        os: string[];
        cpu: string[];
        preferUnplugged: boolean;
      };
      assert.ok(pkg.name.startsWith("@xds/"), `expected @xds scope: ${pkg.name}`);
      assert.equal(pkg.name, platform.packageName);
      assert.equal(pkg.version, expectedVersion);
      assert.deepEqual(pkg.os, [platform.os]);
      assert.deepEqual(pkg.cpu, [...platform.cpu]);
      assert.equal(pkg.preferUnplugged, true);
    }
    assert.deepEqual(cliManifest.optionalDependencies, expectedOptional);

    // Windows on Arm runs the x64 build under emulation.
    const winManifest = JSON.parse(await readFile(join(out, "win32-x64/package.json"), "utf8")) as {
      cpu: string[];
    };
    assert.deepEqual(winManifest.cpu, ["x64", "arm64"]);

    if (process.platform !== "win32") {
      const mode = (await stat(join(out, "cli/bin/xds.js"))).mode;
      assert.ok((mode & 0o111) !== 0, "launcher must be executable");
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
});

test("buildCliPackages fails with requireAll when any target binary is missing", async () => {
  const work = await mkdtemp(join(tmpdir(), "xds-cli-missing-test-"));
  try {
    const binaries = join(work, "binaries");
    const first = CLI_PLATFORMS[0];
    assert.ok(first);
    await mkdir(join(binaries, first.target), { recursive: true });
    await writeFile(join(binaries, first.target, "xds"), "mock\n");

    await assert.rejects(
      buildCliPackages({ binaries, out: join(work, "dist"), requireAll: true }),
      /Missing CLI binaries/,
    );
  } finally {
    await rm(work, { recursive: true, force: true });
  }
});

test("launcher resolves the platform binary, passes args and npm env vars, and errors cleanly when absent", async () => {
  const host = hostPlatform();
  assert.ok(host);
  const work = await mkdtemp(join(tmpdir(), "xds-cli-launcher-test-"));
  try {
    const out = join(work, "dist");
    const stub = join(work, process.platform === "win32" ? "xds.exe" : "xds");
    await writeFile(stub, "placeholder\n");
    await buildCliPackages({ binary: stub, out });

    // Arrange node_modules/@xds/cli and @xds/cli-<os>-<arch> to exercise launcher resolution.
    const nodeModules = join(work, "app/node_modules/@xds");
    await mkdir(join(nodeModules, "cli/bin"), { recursive: true });
    const launcher = join(nodeModules, "cli/bin/xds.js");
    await writeFile(launcher, await readFile(join(out, "cli/bin/xds.js"), "utf8"));

    // Without the platform package, the launcher prints a helpful error and exits 1.
    const missing = spawnSync(process.execPath, [launcher, "--version"], {
      encoding: "utf8",
      env: { ...process.env, XDS_BINARY: "" },
    });
    assert.equal(missing.status, 1);
    assert.ok(missing.stderr.includes(host.packageName), missing.stderr);

    // With XDS_BINARY pointing to a small script (on Unix), verify args, exit code and env vars.
    if (process.platform !== "win32") {
      const mockBin = join(work, "mock-xds");
      await writeFile(
        mockBin,
        `#!/bin/sh\nprintf '%s|%s|%s\\n' "$XDS_MANAGED_BY" "$XDS_NPM_LAUNCHER" "$*"\nexit 42\n`,
      );
      await chmod(mockBin, 0o755);
      const ran = spawnSync(process.execPath, [launcher, "list", "--json"], {
        encoding: "utf8",
        env: { ...process.env, XDS_BINARY: mockBin },
      });
      assert.equal(ran.status, 42);
      assert.equal(ran.stdout.trim(), `npm|${await realpath(launcher)}|list --json`);
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
});
