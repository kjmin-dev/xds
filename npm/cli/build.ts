// Assembles `@xds/cli` and its five platform binary packages into `npm/dist/cli`, ready for
// `npm/cli/consumer.ts` and `npm/publish.ts cli`:
//
//   node npm/cli/build.ts --binaries <dir> [--out <dir>] [--require-all]
//   node npm/cli/build.ts --binary <path> [--out <dir>]
//
// With `--binaries <dir>`, `<dir>` holds one directory per Rust target containing `xds` (or
// `xds.exe`), matching how `.github/workflows/release.yml` unpacks the release archives:
//
//   <dir>/aarch64-apple-darwin/xds
//   <dir>/x86_64-pc-windows-msvc/xds.exe
//
// With `--binary <path>`, only the current host's platform package is built alongside `@xds/cli`,
// which is how local checks and CI verify the launcher on one machine. A release passes
// `--require-all`, which fails if any of the five target binaries is missing.

import { chmod, copyFile, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { DOCS_SITE, PACKAGE_METADATA } from "../package-metadata.ts";
import { releaseVersion } from "../release-version.ts";
import { CLI_PACKAGE, CLI_PLATFORMS, type CliPlatform, hostPlatform } from "./platforms.ts";

const root = resolve(import.meta.dirname, "../..");
const launcherDir = join(import.meta.dirname, "launcher");
export const HOMEPAGE = `${DOCS_SITE}/cli/install/`;
export const CLI_DESCRIPTION =
  "Cross-platform design system CLI and stdio MCP server: scaffold projects, validate DTCG themes, check WCAG contrast, inspect components, and eject web UI.";
export const CLI_KEYWORDS = [
  "design-system",
  "design-tokens",
  "dtcg",
  "wcag",
  "scaffold",
  "template",
  "cli",
  "mcp",
  "model-context-protocol",
  "coding-agent",
  "eject",
  "cross-platform",
  "a2ui",
  "xds",
];

export type BuildOptions = {
  binaries?: string;
  binary?: string;
  out?: string;
  requireAll?: boolean;
};

export type BuildResult = {
  version: string;
  out: string;
  built: string[];
  missing: string[];
};

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

async function writeJson(path: string, value: unknown): Promise<void> {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

function assertNoPlaceholder(label: string, text: string): void {
  if (/\bacme\b/i.test(text)) {
    throw new Error(`${label} still contains the placeholder name "acme"`);
  }
}

async function resolveBinary(
  platform: CliPlatform,
  options: { binaries?: string; binary?: string },
): Promise<string | undefined> {
  const file = platform.os === "win32" ? "xds.exe" : "xds";
  if (options.binaries) {
    const candidate = join(resolve(options.binaries), platform.target, file);
    if (await exists(candidate)) return candidate;
  }
  if (options.binary) {
    const host = hostPlatform();
    if (host && host.target === platform.target) {
      const candidate = resolve(options.binary);
      if (await exists(candidate)) return candidate;
    }
  }
  return undefined;
}

async function writePlatformPackage(
  platform: CliPlatform,
  binary: string,
  version: string,
  out: string,
): Promise<string> {
  const file = platform.os === "win32" ? "xds.exe" : "xds";
  const directory = join(out, platform.dir);
  await mkdir(join(directory, "bin"), { recursive: true });
  await copyFile(binary, join(directory, "bin", file));
  await chmod(join(directory, "bin", file), 0o755);
  await copyFile(join(root, "LICENSE"), join(directory, "LICENSE"));

  const readme =
    `# ${platform.packageName}\n\n` +
    `The native xds binary for ${platform.label}. Install [${CLI_PACKAGE}](https://www.npmjs.com/package/${CLI_PACKAGE}) instead: npm selects the package for your platform automatically.\n`;
  assertNoPlaceholder(`${platform.packageName} README.md`, readme);
  await writeFile(join(directory, "README.md"), readme);

  const manifest = {
    name: platform.packageName,
    version,
    description: `The xds CLI binary for ${platform.label}.`,
    ...PACKAGE_METADATA,
    homepage: HOMEPAGE,
    repository: { ...PACKAGE_METADATA.repository, directory: "cli" },
    os: [platform.os],
    cpu: [...platform.cpu],
    files: ["bin"],
    // Yarn Plug'n'Play would otherwise keep the binary inside a zip, where it cannot run.
    preferUnplugged: true,
  };
  assertNoPlaceholder(`${platform.packageName} package.json`, JSON.stringify(manifest));
  await writeJson(join(directory, "package.json"), manifest);
  return platform.packageName;
}

async function writeLauncherPackage(version: string, out: string): Promise<void> {
  const directory = join(out, "cli");
  await mkdir(join(directory, "bin"), { recursive: true });

  const launcher = await readFile(join(launcherDir, "bin/xds.js"), "utf8");
  assertNoPlaceholder(`${CLI_PACKAGE} bin/xds.js`, launcher);
  await writeFile(join(directory, "bin/xds.js"), launcher);
  await chmod(join(directory, "bin/xds.js"), 0o755);

  const readme = await readFile(join(launcherDir, "README.md"), "utf8");
  assertNoPlaceholder(`${CLI_PACKAGE} README.md`, readme);
  await writeFile(join(directory, "README.md"), readme);
  await copyFile(join(root, "LICENSE"), join(directory, "LICENSE"));

  const optionalDependencies: Record<string, string> = {};
  for (const platform of CLI_PLATFORMS) {
    optionalDependencies[platform.packageName] = version;
  }

  const manifest = {
    name: CLI_PACKAGE,
    version,
    description: CLI_DESCRIPTION,
    keywords: CLI_KEYWORDS,
    ...PACKAGE_METADATA,
    homepage: HOMEPAGE,
    repository: { ...PACKAGE_METADATA.repository, directory: "npm/cli" },
    type: "module",
    bin: { xds: "bin/xds.js" },
    files: ["bin"],
    engines: { node: ">=18" },
    optionalDependencies,
  };
  assertNoPlaceholder(`${CLI_PACKAGE} package.json`, JSON.stringify(manifest));
  await writeJson(join(directory, "package.json"), manifest);
}

export async function buildCliPackages(options: BuildOptions): Promise<BuildResult> {
  if (!options.binaries && !options.binary) {
    throw new Error("Pass --binaries <dir> or --binary <path>.");
  }
  const version = await releaseVersion(root);
  const out = resolve(options.out ?? join(root, "npm/dist/cli"));
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });

  const built: string[] = [];
  const missing: string[] = [];
  for (const platform of CLI_PLATFORMS) {
    const binary = await resolveBinary(platform, options);
    if (binary) {
      built.push(await writePlatformPackage(platform, binary, version, out));
    } else {
      missing.push(`${platform.packageName} (${platform.target})`);
    }
  }

  if (built.length === 0) {
    throw new Error(
      `No matching CLI binary found (checked ${options.binaries ?? options.binary}).`,
    );
  }
  if (options.requireAll && missing.length > 0) {
    throw new Error(`Missing CLI binaries for:\n  ${missing.join("\n  ")}`);
  }

  await writeLauncherPackage(version, out);
  return { version, out, built: [...built, CLI_PACKAGE], missing };
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      binaries: { type: "string" },
      binary: { type: "string" },
      out: { type: "string", default: join(root, "npm/dist/cli") },
      "require-all": { type: "boolean", default: false },
    },
  });
  const result = await buildCliPackages({
    binaries: values.binaries,
    binary: values.binary,
    out: values.out,
    requireAll: values["require-all"],
  });
  console.log(`${CLI_PACKAGE} ${result.version} in ${result.out}`);
  for (const name of result.built) console.log(`  ${name}`);
  if (result.missing.length > 0) {
    console.log("Skipped platforms with no binary:");
    for (const name of result.missing) console.log(`  ${name}`);
  }
}
