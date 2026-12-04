/** The npm package name of the CLI launcher, published under the @xds scope. */
export const CLI_PACKAGE = "@xds/cli";

export type CliPlatform = {
  readonly target: string;
  readonly os: "darwin" | "linux" | "win32";
  readonly arch: "arm64" | "x64";
  readonly cpu: readonly ("arm64" | "x64")[];
  readonly dir: string;
  readonly packageName: `@xds/cli-${string}`;
  readonly label: string;
};

/**
 * The Rust release targets each npm platform package wraps. `os` and `cpu` use Node's names.
 * Windows on Arm runs the x64 build under emulation, so `@xds/cli-win32-x64` accepts both CPUs.
 */
export const CLI_PLATFORMS: readonly CliPlatform[] = [
  {
    target: "aarch64-apple-darwin",
    os: "darwin",
    arch: "arm64",
    cpu: ["arm64"],
    dir: "darwin-arm64",
    packageName: "@xds/cli-darwin-arm64",
    label: "macOS on Apple silicon",
  },
  {
    target: "x86_64-apple-darwin",
    os: "darwin",
    arch: "x64",
    cpu: ["x64"],
    dir: "darwin-x64",
    packageName: "@xds/cli-darwin-x64",
    label: "macOS on Intel",
  },
  {
    target: "aarch64-unknown-linux-musl",
    os: "linux",
    arch: "arm64",
    cpu: ["arm64"],
    dir: "linux-arm64",
    packageName: "@xds/cli-linux-arm64",
    label: "Linux on arm64",
  },
  {
    target: "x86_64-unknown-linux-musl",
    os: "linux",
    arch: "x64",
    cpu: ["x64"],
    dir: "linux-x64",
    packageName: "@xds/cli-linux-x64",
    label: "Linux on x64",
  },
  {
    target: "x86_64-pc-windows-msvc",
    os: "win32",
    arch: "x64",
    cpu: ["x64", "arm64"],
    dir: "win32-x64",
    packageName: "@xds/cli-win32-x64",
    label: "Windows on x64 (and Arm64 under emulation)",
  },
];

/** The platform binary packages, then `@xds/cli`, which lists them as optional dependencies. */
export const CLI_NPM_PACKAGES: readonly string[] = [
  ...CLI_PLATFORMS.map((platform) => platform.packageName),
  CLI_PACKAGE,
];

/** The platform entry for the current Node host, or undefined on unsupported platforms. */
export function hostPlatform(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): CliPlatform | undefined {
  const normalizedArch = platform === "win32" && arch === "arm64" ? "x64" : arch;
  return CLI_PLATFORMS.find((entry) => entry.os === platform && entry.arch === normalizedArch);
}
