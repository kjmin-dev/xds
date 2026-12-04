// Keeps the lists marked `keep-sorted start` … `keep-sorted end` in order.
//
//   node tools/keep-sorted.ts          fail on a marked list that is out of order (check:sorted)
//   node tools/keep-sorted.ts --fix    sort them (fmt)
//
// A list that every new component extends (the exports of a library, the specimens of a design
// preview, the keys of a state) conflicts in every pair of pull requests that both append to its
// end. Kept in alphabetical order, two additions land in different places, and git merges them.
// The order is held by keep-sorted (https://github.com/google/keep-sorted), which reads the
// markers in a comment of any language; this finds the files that have them, since it needs to
// be given each one.

import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(import.meta.dirname, "..");
// A marker opens a comment line; one named in prose, as in this file, is not a list.
const MARKER = /^\s*(\/\/|#|<!--|\/\*|\*|--)\s*keep-sorted start/m;
// What a project builds or installs, when it is not a git repository yet and has no .gitignore
// to read.
const SKIPPED = new Set([
  ".git",
  "node_modules",
  "target",
  "build",
  "dist",
  ".dart_tool",
  ".gradle",
]);

function files(): string[] {
  try {
    const listed = execFileSync(
      "git",
      ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
      { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 28 },
    );
    return listed.split("\0").filter(Boolean);
  } catch {
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (SKIPPED.has(entry.name)) continue;
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (entry.isFile()) found.push(relative(root, path));
      }
    };
    walk(root);
    return found;
  }
}

const marked = files().filter((path) => {
  try {
    // Pictures and other large files hold no list.
    if (statSync(join(root, path)).size > 4 << 20) return false;
    return MARKER.test(readFileSync(join(root, path), "utf8"));
  } catch {
    return false;
  }
});

const mode = process.argv.includes("--fix") ? "fix" : "lint";
const result = spawnSync("keep-sorted", ["--mode", mode, "--allow-no-files", ...marked], {
  cwd: root,
  stdio: "inherit",
});
if (result.error) {
  console.error(
    `keep-sorted could not run (${result.error.message}): \`mise install\` installs it.`,
  );
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}
