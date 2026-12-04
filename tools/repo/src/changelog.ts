// The changelog's entries that no release has yet, one file each in changes/.
//
//   node tools/repo/src/changelog.ts check              fail on a fragment that is not an entry
//   node tools/repo/src/changelog.ts notes              print the next release's notes
//   node tools/repo/src/changelog.ts release [version]  move them into CHANGELOG.md
//
// Every pull request used to add its entry at the top of `## Unreleased` in CHANGELOG.md, so any
// two open at once conflicted there. A fragment is a file of its own, which no other pull request
// touches, and the release writes them all into CHANGELOG.md at once, under the version of
// cli/Cargo.toml unless given another. The entries are ordered by their topic, the bold words they
// start with, so that the same topic's entries sit together whatever order they landed in.

import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

/** Where the fragments are, from the repository's root. */
export const CHANGES = "changes";

/** The file in CHANGES that says how to write one, and is not one. */
const GUIDE = "README.md";

export type Entry = {
  /** The bold words the entry starts with: a component, a library, `Release`. */
  topic: string;
  /** The entry as written, from its `- ` on, without a trailing newline. */
  text: string;
  /** The fragment it is in, for the order of entries on one topic and for errors. */
  file: string;
};

export class FragmentError extends Error {}

const NAME = /^[a-z0-9][a-z0-9-]*\.md$/;
const START = /^- \*\*([^*]+)\*\* — \S/;
const CONTINUED = /^ {2,}\S/;

/** The entries of one fragment, which holds one or more and nothing else. */
export function parseFragment(file: string, content: string): Entry[] {
  if (!NAME.test(file)) {
    throw new FragmentError(
      `${CHANGES}/${file}: name a fragment in lowercase letters, digits and dashes, ending in .md`,
    );
  }
  if (content.trim() === "") throw new FragmentError(`${CHANGES}/${file}: it has no entry`);
  const entries: Entry[] = [];
  const lines = content.replace(/\n+$/, "").split("\n");
  for (const [index, line] of lines.entries()) {
    const where = `${CHANGES}/${file}:${index + 1}`;
    const topic = START.exec(line)?.[1];
    const last = entries.at(-1);
    if (topic) {
      entries.push({ topic: topic.trim(), text: line.trimEnd(), file });
    } else if (CONTINUED.test(line) && last) {
      last.text += `\n${line.trimEnd()}`;
    } else if (line.trim() === "") {
      // A blank line would split the list in two once the release joins the fragments.
      throw new FragmentError(`${where}: an entry has no blank lines, and entries none between`);
    } else {
      throw new FragmentError(
        `${where}: an entry starts \`- **Topic** — \`, and its other lines are indented`,
      );
    }
  }
  return entries;
}

/** By topic, then by fragment, then as written: an order that does not depend on git. */
export function sortEntries(entries: readonly Entry[]): Entry[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .toSorted(
      (a, b) =>
        a.entry.topic.localeCompare(b.entry.topic, "en", { sensitivity: "base" }) ||
        a.entry.file.localeCompare(b.entry.file, "en") ||
        a.index - b.index,
    )
    .map(({ entry }) => entry);
}

/** The notes of the next release: its entries, one list. */
export function notes(entries: readonly Entry[]): string {
  return sortEntries(entries)
    .map((entry) => `${entry.text}\n`)
    .join("");
}

const VERSION = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

/** CHANGELOG.md with a section for `version` that holds the entries, above the releases before it. */
export function release(changelog: string, version: string, entries: readonly Entry[]): string {
  if (!VERSION.test(version)) throw new FragmentError(`${version} is not a version`);
  if (entries.length === 0) throw new FragmentError(`${CHANGES} has no entry to release`);
  const lines = changelog.split("\n");
  if (lines.includes(`## ${version}`)) {
    throw new FragmentError(`CHANGELOG.md already has a section for ${version}`);
  }
  const section = `## ${version}\n\n${notes(entries)}`;
  const first = lines.findIndex((line) => line.startsWith("## "));
  if (first === -1) return `${changelog.replace(/\n*$/, "\n\n")}${section}`;
  return [...lines.slice(0, first), ...section.split("\n"), ...lines.slice(first)].join("\n");
}

/** Every fragment's entries. */
export async function loadEntries(root: string): Promise<Entry[]> {
  const directory = join(root, CHANGES);
  const files = (await readdir(directory)).filter((file) => file !== GUIDE).toSorted();
  const entries: Entry[] = [];
  for (const file of files) {
    entries.push(...parseFragment(file, await readFile(join(directory, file), "utf8")));
  }
  return entries;
}

/** What is wrong with CHANGELOG.md: an entry written into it before its release. */
export function checkChangelog(changelog: string): string[] {
  return changelog.split("\n").includes("## Unreleased")
    ? [`CHANGELOG.md has a section "## Unreleased": write its entries in ${CHANGES}/ instead`]
    : [];
}

async function main(): Promise<number> {
  const root = join(import.meta.dirname, "../../..");
  const { positionals } = parseArgs({ allowPositionals: true });
  const [command, version] = positionals;
  const changelogPath = join(root, "CHANGELOG.md");
  try {
    const entries = await loadEntries(root);
    const changelog = await readFile(changelogPath, "utf8");
    switch (command) {
      case "check": {
        const problems = checkChangelog(changelog);
        for (const problem of problems) console.error(problem);
        if (problems.length > 0) return 1;
        console.log(`changelog: ${entries.length} entries to release`);
        return 0;
      }
      case "notes":
        process.stdout.write(notes(entries));
        return 0;
      case "release": {
        // The version every package of the release carries, as the token build writes it.
        const { releaseVersion } = await import("../../../npm/release-version.ts");
        const target = version ?? (await releaseVersion(root));
        await writeFile(changelogPath, release(changelog, target, entries));
        const files = [...new Set(entries.map((entry) => entry.file))];
        await Promise.all(files.map((file) => rm(join(root, CHANGES, file))));
        console.log(
          `CHANGELOG.md: ${entries.length} entries under ${target}, from ${files.length} files`,
        );
        return 0;
      }
      default:
        console.error("usage: changelog.ts check | notes | release [version]");
        return 2;
    }
  } catch (error) {
    if (!(error instanceof FragmentError)) throw error;
    console.error(error.message);
    return 1;
  }
}

if (import.meta.main) process.exitCode = await main();
