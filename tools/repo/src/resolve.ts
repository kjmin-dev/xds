// Resolves the conflicts of a merge or a rebase in what the repository generates.
//
//   mise run resolve                 after resolving the sources by hand
//   mise run resolve -- --no-goldens leave Flutter's reference images as they are
//
// Two pull requests that each change the tokens or the component contract both change the files
// generated from them, and git cannot merge those the way the generator would: by running it on
// the merged sources. This runs the token build (`mise run tokens`), which writes every file it
// owns, and the README lists and the guides' versions between their markers, and stages each
// file the build changed that has no conflict left in it. A conflict among Flutter's reference
// images is resolved by drawing them again (`mise run //flutter:goldens`, which needs Docker).
// What is left is for a person: it lists the files that still hold conflict markers.

import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

/** Flutter's reference images, which only the goldens task draws. */
export const GOLDENS = "flutter/ui/test/goldens/";

/** Whether `text` still holds a conflict that git marked. */
export function hasConflictMarkers(text: string) {
  return /^(<{7}|>{7})( |$)/m.test(text);
}

export type Options = {
  root: string;
  /** Writes the generated files from the merged sources. */
  build: readonly string[];
  /** Draws the reference images again, or nothing when they are to stay as they are. */
  goldens?: readonly string[];
  log?: (line: string) => void;
};

export type Result = {
  /** What the build or the goldens wrote, now staged. */
  staged: string[];
  /** Files that still hold a conflict: for a person to resolve. */
  left: string[];
};

function git(root: string, ...args: string[]) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" });
}

function paths(output: string) {
  return output.split("\0").filter(Boolean);
}

function read(root: string, path: string) {
  try {
    return readFileSync(join(root, path));
  } catch {
    return undefined;
  }
}

function run(root: string, [command = "", ...args]: readonly string[]) {
  return spawnSync(command, args, { cwd: root, stdio: "inherit" }).status === 0;
}

/** The files that differ from the index, unmerged ones included, as they are now. */
function changed(root: string) {
  return new Map(
    paths(git(root, "diff", "--name-only", "-z")).map((path) => [path, read(root, path)]),
  );
}

function withMarkers(root: string, files: Iterable<string>) {
  return [...files].filter((path) => {
    const content = read(root, path);
    return content !== undefined && hasConflictMarkers(content.toString("utf8"));
  });
}

export function resolve({ root, build, goldens, log = console.log }: Options): Result {
  const unmerged = new Set(paths(git(root, "diff", "--name-only", "--diff-filter=U", "-z")));
  const before = changed(root);

  if (!run(root, build)) {
    // The sources it reads (design/tokens, design/components.json) still hold a conflict.
    log("The build failed. Resolve these by hand first, then run this again:");
    for (const path of withMarkers(root, unmerged)) log(`  ${path}`);
    return { staged: [], left: withMarkers(root, unmerged) };
  }

  const staged: string[] = [];
  for (const [path, content] of changed(root)) {
    const old = before.get(path);
    // A file the build left as it was is not its to stage, nor one it could not finish.
    if (content === undefined || (old !== undefined && content.equals(old))) continue;
    if (hasConflictMarkers(content.toString("utf8"))) continue;
    staged.push(path);
  }

  const images = [...unmerged].filter((path) => path.startsWith(GOLDENS));
  if (images.length > 0) {
    if (!goldens) {
      log(`Left Flutter's reference images unresolved; \`mise run //flutter:goldens\` draws them.`);
    } else if (withMarkers(root, unmerged).some((path) => path.startsWith("flutter/"))) {
      log("Left Flutter's reference images unresolved: Flutter's sources still hold a conflict.");
    } else if (run(root, goldens)) {
      // Each is drawn from the merged sources, even one that came out as one side had it.
      staged.push(...images.filter((path) => !staged.includes(path)));
    } else {
      log(
        "Drawing Flutter's reference images failed: resolve them with `mise run //flutter:goldens`.",
      );
    }
  }

  if (staged.length > 0) git(root, "add", "--", ...staged);
  const left = paths(git(root, "diff", "--name-only", "--diff-filter=U", "-z"));
  return { staged: staged.toSorted(), left };
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { "no-goldens": { type: "boolean" } } });
  const root = join(import.meta.dirname, "../../..");
  const { staged, left } = resolve({
    root,
    build: ["node", "tools/design-build/src/build.ts"],
    goldens: values["no-goldens"] ? undefined : ["mise", "run", "//flutter:goldens"],
  });
  for (const path of staged) console.log(`resolved ${path}`);
  if (left.length > 0) {
    console.log("Still to resolve by hand:");
    for (const path of left) console.log(`  ${path}`);
  }
  process.exitCode = left.length > 0 ? 1 : 0;
}
