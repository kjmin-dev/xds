import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * The places outside the generated code that name the release: the versions an app is told to
 * install, the examples that print one, and the theme file of the consumer checks, which names the
 * contract version it was written for. Each pattern captures the version in its one group.
 *
 * They are written by the token build, like the theme contract, so that changing the version in
 * `cli/Cargo.toml` and running `mise run tokens` is the whole of a release's version change, and
 * `check:generated` fails when one of them is left behind.
 */
const PLACES: Record<string, RegExp[]> = {
  "docs/cli.md": [
    /`XDS_VERSION` \| Specific release version to install, such as `([^`]+)`/,
    /\| XDS_VERSION=(\S+) XDS_INSTALL_DIR=/,
    /\$env:XDS_VERSION = '([^']+)'/,
    /xds self-update --version (\S+)/g,
    /save this as `brand\.json`[\s\S]*?"version": "([^"]+)"/,
    /Ejected from @xds\/react (\S+) into/,
    /^Upgraded Shop from xds \S+ to (\S+)$/m,
  ],
  "docs/compose-library.md": [/"io\.github\.kjmin-dev:xds-ui:([^"]+)"/g],
  "docs/flutter-library.md": [/^ {2}xds_ui: \^(\S+)$/gm],
  "docs/gpui-library.md": [/^xds-ui = "([^"]+)"$/gm, /dist\/unpacked\/xds-(?:ui|tokens)-([^"]+)"/g],
  "docs/swift-library.md": [/xds-swift\.git", from: "([^"]+)"/g],
  "npm/web/consumer/brand.json": [/^ {2}"version": "([^"]+)"/m],
  "npm/web/consumer/variants.json": [/^ {2}"contractVersion": "([^"]+)"/m],
};

/** Writes `version` into each place, as `[path, content]` pairs of the token build. */
export async function releaseDocOutputs(
  root: string,
  version: string,
): Promise<[path: string, content: string][]> {
  const outputs: [path: string, content: string][] = [];
  for (const [path, patterns] of Object.entries(PLACES)) {
    let content = await readFile(join(root, path), "utf8");
    for (const pattern of patterns) {
      let found = false;
      content = content.replace(pattern, (match: string, current: string) => {
        found = true;
        // The version ends each pattern but the paths, where it is still its own last occurrence.
        const at = match.lastIndexOf(current);
        return match.slice(0, at) + version + match.slice(at + current.length);
      });
      // A place that was reworded would otherwise keep its old version without a word.
      if (!found)
        throw new Error(
          `${path} no longer matches ${pattern}: name the release there again, or change the pattern in npm/release-docs.ts`,
        );
    }
    outputs.push([path, content]);
  }
  return outputs;
}
