// Fails when React Compiler cannot compile a component or a hook of a library:
//
//   node tools/react-compiler/src/check.ts packages/ui/src [more directories]
//
// See compile.ts for why a function the compiler leaves out is a failure. Fix what it reports:
// most often by reading a ref in an effect or a handler rather than while rendering, or by
// keeping a value that changes in state. Where a function has to stay as it is, opt it out with
// a `"use no memo"` directive and a comment that says why; this lists how many did.

import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { compile, describe } from "./compile.ts";

const dirs = process.argv.slice(2);
if (dirs.length === 0) {
  console.error("usage: node tools/react-compiler/src/check.ts <directory>...");
  process.exit(2);
}

const problems: string[] = [];
let compiled = 0;
let optedOut = 0;
for (const dir of dirs) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  for (const entry of entries) {
    // Tests are not shipped, and declarations hold no functions.
    if (!entry.isFile() || !/(?<!\.test|\.d)\.tsx?$/.test(entry.name)) continue;
    const file = join(entry.parentPath, entry.name);
    const result = compile(await readFile(file, "utf8"), file, "typescript");
    compiled += result.compiled;
    optedOut += result.optedOut;
    problems.push(...describe(relative(process.cwd(), file), result.failures));
  }
}

if (problems.length > 0) {
  console.error(
    `React Compiler left out ${problems.length} component${problems.length === 1 ? "" : "s"} or hook${problems.length === 1 ? "" : "s"}:\n  ${problems.join("\n  ")}`,
  );
  process.exit(1);
}
console.log(
  `React Compiler compiled ${compiled} components and hooks in ${dirs.join(", ")}${optedOut > 0 ? `; ${optedOut} opted out with "use no memo"` : ""}`,
);
