// Fails when A2UI has a version of its specification newer than the one the catalogs are
// written for, which is how a new version becomes a task (docs/a2ui.md, "Checks"). A scheduled
// workflow (.github/workflows/a2ui.yml) runs it:
//
//   node a2ui/specification.ts
//
// The versions are the `specification/v<major>_<minor>[_<patch>]` directories of A2UI's
// repository, where each version's schemas are published. GITHUB_TOKEN, when it is set, lifts the
// API's limit for anonymous requests.

import { PROTOCOL_VERSION } from "./catalog.ts";

const LISTING = "https://api.github.com/repos/a2ui-project/a2ui/contents/specification";

type Version = [major: number, minor: number, patch: number];

/** A version written `1.0` or `0.9.1`, or a directory named `v1_0` or `v0_9_1`. */
export function parseVersion(text: string): Version | undefined {
  const match = /^v?(\d+)[._](\d+)(?:[._](\d+))?$/.exec(text);
  if (!match) return undefined;
  return [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)];
}

const compare = (a: Version, b: Version) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** The names among `names` that are versions newer than `current`, oldest first. */
export function newerVersions(names: readonly string[], current: string): string[] {
  const base = parseVersion(current);
  if (!base) throw new Error(`${current} is not a version`);
  return names
    .map((name) => [name, parseVersion(name)] as const)
    .filter((entry): entry is readonly [string, Version] => entry[1] !== undefined)
    .filter(([, version]) => compare(version, base) > 0)
    .sort(([, a], [, b]) => compare(a, b))
    .map(([name]) => name);
}

if (import.meta.main) {
  const token = process.env.GITHUB_TOKEN;
  const response = await fetch(LISTING, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "xds-a2ui-check",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!response.ok) throw new Error(`${LISTING}: ${response.status} ${response.statusText}`);
  const entries = (await response.json()) as { name: string; type: string }[];
  const names = entries.filter((entry) => entry.type === "dir").map((entry) => entry.name);
  if (!names.some((name) => parseVersion(name))) {
    throw new Error(`${LISTING} lists no versions: the repository's layout changed`);
  }
  const newer = newerVersions(names, PROTOCOL_VERSION);
  if (newer.length > 0) {
    console.error(
      `A2UI's specification has ${newer.join(", ")}, newer than ${PROTOCOL_VERSION}, which the catalogs are written for. docs/a2ui.md says the extension keeps to the current version.`,
    );
    process.exitCode = 1;
  } else {
    console.log(`A2UI ${PROTOCOL_VERSION} is the newest version of the specification.`);
  }
}
