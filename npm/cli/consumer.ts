// External consumer check for `@xds/cli` and its platform binary packages:
//
//   node npm/cli/consumer.ts [--binary <path> | --binaries <dir> | --skip-build] [--out <dir>]
//
// Builds (unless `--skip-build`) the packages into `npm/dist/cli`, packs every built package with
// `npm pack`, installs the host platform package and `@xds/cli` into a fresh directory outside the
// repository, and verifies `--version`, `list --json`, `self-update --check --json`, and `mcp`
// over stdio.

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { releaseVersion } from "../release-version.ts";
import { buildCliPackages } from "./build.ts";
import { CLI_PACKAGE, hostPlatform } from "./platforms.ts";

const root = resolve(import.meta.dirname, "../..");
const NPM = process.platform === "win32" ? "npm.cmd" : "npm";

function run(command: string, args: string[], cwd: string, env?: NodeJS.ProcessEnv): string {
  const result = spawnSync(command, args, {
    cwd,
    env: env ?? process.env,
    encoding: "utf8",
    // On Windows, npm.cmd and .cmd shims in node_modules/.bin run through cmd.exe.
    shell: process.platform === "win32" && command.endsWith(".cmd"),
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed (${result.status}):\n${result.stdout}\n${result.stderr}`,
    );
  }
  return result.stdout;
}

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

/** Ensures a built CLI binary exists when the caller passed neither `--binary` nor `--binaries`. */
async function defaultBinary(): Promise<string> {
  const file = process.platform === "win32" ? "xds.exe" : "xds";
  const debug = join(root, "target/debug", file);
  if (!(await exists(debug))) {
    run("cargo", ["build", "--package", "xds"], root);
  }
  return debug;
}

async function verifyMcp(
  bin: string,
  cwd: string,
  downloadBase: string,
  expectedVersion: string,
): Promise<void> {
  const child = spawn(bin, ["mcp"], {
    cwd,
    env: { ...process.env, XDS_DOWNLOAD_BASE: downloadBase },
    stdio: ["pipe", "pipe", "pipe"],
    shell: process.platform === "win32" && bin.endsWith(".cmd"),
  });
  const stderrChunks: string[] = [];
  child.stderr.on("data", (chunk: Buffer) => {
    stderrChunks.push(chunk.toString("utf8"));
  });
  const exited = new Promise<number | null>((resolveExit, rejectExit) => {
    child.on("error", rejectExit);
    child.on("exit", (code) => {
      resolveExit(code);
    });
  });

  const lines = createInterface({ input: child.stdout });
  const iterator = lines[Symbol.asyncIterator]();

  const send = (message: unknown) => {
    child.stdin.write(`${JSON.stringify(message)}\n`);
  };
  const answer = async (id: number): Promise<Record<string, unknown>> => {
    for (;;) {
      const next = await iterator.next();
      if (next.done) {
        throw new Error(`xds mcp hung up before replying to ${id}:\n${stderrChunks.join("")}`);
      }
      const message = JSON.parse(next.value) as Record<string, unknown>;
      if (message.id === id) return message;
    }
  };

  try {
    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "consumer-check", version: "0" },
      },
    });
    const hello = await answer(1);
    const serverInfo = (hello.result as { serverInfo: { name: string; version: string } })
      .serverInfo;
    assert.equal(serverInfo.name, "xds");
    assert.equal(serverInfo.version, expectedVersion);

    send({ jsonrpc: "2.0", method: "notifications/initialized" });
    send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const listed = await answer(2);
    const tools = (listed.result as { tools: { name: string }[] }).tools.map((tool) => tool.name);
    assert.ok(tools.includes("self_update"), `MCP tools missing self_update: ${tools.join(", ")}`);

    send({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "self_update", arguments: {} },
    });
    const checked = await answer(3);
    const result = checked.result as { isError: boolean; content: { text: string }[] };
    assert.equal(result.isError, false, JSON.stringify(checked));
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as {
      current: string;
      target: string;
      updateAvailable: boolean;
      updated: boolean;
      method: string;
      command: string;
    };
    assert.equal(payload.current, expectedVersion);
    assert.equal(payload.target, "99.0.0");
    assert.equal(payload.updateAvailable, true);
    assert.equal(payload.updated, false);
    assert.equal(payload.method, "npm-local");
    assert.equal(payload.command, `npm install ${CLI_PACKAGE}@99.0.0`);

    child.stdin.end();
    lines.close();
    const code = await exited;
    assert.equal(code, 0, `xds mcp exited with ${code}:\n${stderrChunks.join("")}`);
  } finally {
    child.stdin.end();
    lines.close();
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
    }
    await exited.catch(() => undefined);
  }
}

const { values } = parseArgs({
  options: {
    binaries: { type: "string" },
    binary: { type: "string" },
    out: { type: "string", default: join(root, "npm/dist/cli") },
    "skip-build": { type: "boolean", default: false },
  },
});

const out = resolve(values.out);
const version = await releaseVersion(root);
const host = hostPlatform();
if (!host) {
  throw new Error(`Unsupported host platform ${process.platform}/${process.arch}`);
}

if (!values["skip-build"]) {
  const binary = !values.binaries && !values.binary ? await defaultBinary() : values.binary;
  await buildCliPackages({ binaries: values.binaries, binary, out });
}

const work = await mkdtemp(join(tmpdir(), "xds-cli-consumer-"));
try {
  const tarballs = join(work, "tarballs");
  const app = join(work, "app");
  const mockRelease = join(work, "release");
  await Promise.all([
    writeFile(join(work, ".npmrc"), "audit=false\nfund=false\n"),
    mkdir(tarballs, { recursive: true }),
    mkdir(app, { recursive: true }),
    mkdir(mockRelease, { recursive: true }),
  ]);
  await writeFile(join(mockRelease, "latest"), "v99.0.0\n");

  // Pack every built package under `out` so a broken manifest or missing file fails here.
  const entries = (await readdir(out, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  assert.ok(entries.includes("cli"), `${out} has no cli package directory`);
  assert.ok(entries.includes(host.dir), `${out} has no ${host.dir} platform package directory`);

  const packed = new Map<string, string>();
  for (const name of entries) {
    const dir = join(out, name);
    const manifest = JSON.parse(await readFile(join(dir, "package.json"), "utf8")) as {
      name: string;
      version: string;
    };
    assert.equal(
      manifest.version,
      version,
      `${dir} has version ${manifest.version}, not ${version}`,
    );
    const filename = run(NPM, ["pack", "--silent", "--pack-destination", tarballs], dir)
      .trim()
      .split(/\r?\n/)
      .at(-1);
    assert.ok(filename, `npm pack produced no tarball for ${manifest.name}`);
    packed.set(name, join(tarballs, filename));
  }

  // Install the host platform package and `@xds/cli` into an ordinary app outside the repository.
  // `--offline --no-package-lock --omit=optional` prevents npm from querying the remote registry
  // for the other four platform packages (which may not be published yet), while installing the
  // host tarball directly so the launcher resolves it from `node_modules/@xds/`.
  await writeFile(
    join(app, "package.json"),
    `${JSON.stringify({ name: "xds-cli-consumer", private: true }, null, 2)}\n`,
  );
  const hostTarball = packed.get(host.dir);
  const cliTarball = packed.get("cli");
  assert.ok(hostTarball && cliTarball);
  run(
    NPM,
    [
      "install",
      "--offline",
      "--no-audit",
      "--no-fund",
      "--no-package-lock",
      "--omit=optional",
      hostTarball,
      cliTarball,
    ],
    app,
  );

  const bin = join(app, "node_modules/.bin", process.platform === "win32" ? "xds.cmd" : "xds");

  const versionOutput = run(bin, ["--version"], app).trim();
  assert.equal(versionOutput, `xds ${version}`);

  const listed = JSON.parse(run(bin, ["list", "--json"], app)) as {
    targets: { id: string }[];
    themes: { name: string }[];
  };
  assert.ok(listed.targets.some((target) => target.id === "web-react"));
  assert.ok(listed.themes.some((theme) => theme.name === "indigo"));

  const updateCheck = JSON.parse(
    run(bin, ["--json", "self-update", "--check"], app, {
      ...process.env,
      XDS_DOWNLOAD_BASE: mockRelease,
    }),
  ) as {
    current: string;
    target: string;
    updateAvailable: boolean;
    updated: boolean;
    method: string;
    command: string;
  };
  assert.equal(updateCheck.current, version);
  assert.equal(updateCheck.target, "99.0.0");
  assert.equal(updateCheck.updateAvailable, true);
  assert.equal(updateCheck.updated, false);
  assert.equal(updateCheck.method, "npm-local");
  assert.equal(updateCheck.command, `npm install ${CLI_PACKAGE}@99.0.0`);

  await verifyMcp(bin, app, mockRelease, version);
  console.log(
    `CLI npm consumer check passed (${CLI_PACKAGE}@${version}, ${host.packageName}, ${entries.length} packed packages).`,
  );
} finally {
  await rm(work, { recursive: true, force: true });
}
