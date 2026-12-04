#!/usr/bin/env node
// Runs the native xds binary for this machine. Each platform binary lives in its own package
// (@xds/cli-darwin-arm64 and so on), listed as an optional dependency so npm installs only the
// one matching this OS and CPU.

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { constants } from "node:os";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
// Windows on Arm runs the x64 binary under emulation.
const arch = process.platform === "win32" && process.arch === "arm64" ? "x64" : process.arch;
const platformPackage = `@xds/cli-${process.platform}-${arch}`;
const binaryName = process.platform === "win32" ? "xds.exe" : "xds";

function findBinary() {
  // Lets tests and local builds run the launcher against a specific binary.
  if (process.env.XDS_BINARY) return process.env.XDS_BINARY;
  try {
    return require.resolve(`${platformPackage}/bin/${binaryName}`);
  } catch {
    return undefined;
  }
}

const binary = findBinary();
if (!binary) {
  console.error(
    `xds: the package ${platformPackage} is not installed.\n` +
      "Either there is no xds build for this platform, or optional dependencies were skipped\n" +
      "(npm install --omit=optional, or a lockfile written on another platform).\n" +
      "Builds exist for macOS (arm64, x64), Linux (arm64, x64) and Windows (x64, and arm64 under emulation).\n" +
      "Install options: https://xds.studiocyf.app/cli/install/",
  );
  process.exit(1);
}

// Hand stdin/stdout/stderr directly to the native binary so interactive prompts and `xds mcp`
// stdio JSON-RPC work without buffering. Forward termination signals so MCP servers never orphan.
const child = spawn(binary, process.argv.slice(2), {
  stdio: "inherit",
  env: {
    ...process.env,
    XDS_MANAGED_BY: "npm",
    XDS_NPM_LAUNCHER: fileURLToPath(import.meta.url),
  },
});

// Let the binary handle Ctrl-C and exit with its own cancellation code (130).
process.on("SIGINT", () => {});
for (const signal of ["SIGTERM", "SIGHUP"]) {
  process.on(signal, () => {
    child.kill(signal);
  });
}

child.on("error", (error) => {
  console.error(`xds: could not run ${binary}: ${error.message}`);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.exit(128 + (constants.signals[signal] ?? 0));
  }
  process.exit(code ?? 1);
});
