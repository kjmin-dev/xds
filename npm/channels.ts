// The single declaration of every library channel's stability level and release-train contract
// (docs/library.md, "Stability levels" and "Order of work").
//
// Each channel is explicitly `stable` or `preview`. npm's dist-tag comes from this file, and
// npm/release-train.test.ts checks that the release workflow and channel docs agree with it.

export type Stability = "stable" | "preview";
export type Registry = "npm" | "maven-central" | "crates.io" | "pub.dev";
export type ChannelId = "web" | "react-native" | "compose" | "gpui" | "flutter";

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
    releaseJob: "react-native",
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
};

/**
 * The npm dist-tag for a release: prereleases always go to `next`, `preview` channels to
 * `preview`, and `stable` channels to `latest`.
 */
export function npmDistTag(stability: Stability, version: string): "next" | "preview" | "latest" {
  if (version.includes("-")) return "next";
  return stability === "stable" ? "latest" : "preview";
}
