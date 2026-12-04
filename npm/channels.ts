// The single declaration of every library channel's stability level and release-train contract
// (docs/library.md, "Stability levels" and "Order of work"), and of every extension's on the
// channels that have it (docs/library.md, "Extensions").
//
// Each channel and extension is explicitly `stable` or `preview`, and npm/release-train.test.ts
// checks that the release workflow and the docs agree with this file.

import { CLI_NPM_PACKAGES, CLI_PACKAGE } from "./cli/platforms.ts";

export type Stability = "stable" | "preview";
export type Registry = "npm" | "maven-central" | "crates.io" | "pub.dev" | "swift-package-manager";
export type ChannelId = "web" | "react-native" | "compose" | "gpui" | "flutter" | "swift";

export type ChannelSpec = {
  id: ChannelId;
  registry: Registry;
  stability: Stability;
  /** Required while `stability` is `"preview"`: the upstream dependency forcing preview status. */
  previewReason?: string;
  packages: readonly string[];
  doc: string;
  /** The publishing job in `.github/workflows/release.yml`. */
  releaseJob: string;
};

export const CHANNELS: Record<ChannelId, ChannelSpec> = {
  web: {
    id: "web",
    registry: "npm",
    stability: "preview",
    previewReason: "Zag.js 2 is a prerelease",
    packages: ["@xds/tokens", "@xds/core", "@xds/react", "@xds/solid", "@xds/vue", "@xds/svelte"],
    doc: "docs/web-library.md",
    releaseJob: "web",
  },
  "react-native": {
    id: "react-native",
    registry: "npm",
    stability: "preview",
    previewReason: "React Native is 0.x",
    packages: ["@xds/react-native"],
    doc: "docs/react-native-library.md",
    releaseJob: "react-native-publish",
  },
  compose: {
    id: "compose",
    registry: "maven-central",
    stability: "preview",
    previewReason: "kotlinx-datetime is 0.x",
    packages: ["io.github.kjmin-dev:xds-ui"],
    doc: "docs/compose-library.md",
    releaseJob: "maven-publish",
  },
  gpui: {
    id: "gpui",
    registry: "crates.io",
    stability: "preview",
    previewReason: "GPUI and GPUI Kit are 0.x",
    packages: ["xds-tokens", "xds-ui"],
    doc: "docs/gpui-library.md",
    releaseJob: "gpui",
  },
  flutter: {
    id: "flutter",
    registry: "pub.dev",
    stability: "preview",
    previewReason: "intl is 0.x and pinned by Flutter localizations",
    packages: ["xds_ui"],
    doc: "docs/flutter-library.md",
    releaseJob: "flutter-publish",
  },
  swift: {
    id: "swift",
    registry: "swift-package-manager",
    stability: "stable",
    packages: ["XdsUI"],
    doc: "docs/swift-library.md",
    releaseJob: "swift",
  },
};

export type ExtensionId = "a2ui-react";

/**
 * An extension on one channel: built on the channel's packages, carrying the release's version,
 * and published by a job of its own after the channel's, so that a release is complete without
 * it (docs/library.md, "Extensions").
 */
export type ExtensionSpec = Omit<ChannelSpec, "id"> & {
  id: ExtensionId;
  /** The channel whose packages it is built on and whose release job it follows. */
  channel: ChannelId;
};

export const EXTENSIONS: Record<ExtensionId, ExtensionSpec> = {
  "a2ui-react": {
    id: "a2ui-react",
    channel: "web",
    registry: "npm",
    stability: "preview",
    previewReason: "A2UI's React renderer is 0.x",
    packages: ["@xds/a2ui-react"],
    doc: "docs/a2ui-react.md",
    releaseJob: "a2ui-react",
  },
};

export const CLI_NPM = {
  package: CLI_PACKAGE,
  packages: CLI_NPM_PACKAGES,
  doc: "docs/cli.md",
  releaseJob: "cli-npm",
} as const;

/**
 * The npm dist-tag for a release: a prerelease goes to `next`, and every release to `latest`,
 * whatever its channel's stability, so that `npm install @xds/react` takes the release. A
 * `preview` channel's promises are in its stability level, not in a tag an install has to name.
 */
export function npmDistTag(version: string): "next" | "latest" {
  return version.includes("-") ? "next" : "latest";
}
