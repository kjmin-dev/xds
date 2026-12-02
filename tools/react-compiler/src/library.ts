// The last step of a React library's build, after tsrs has emitted its JavaScript.

import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { compile, describe } from "./compile.ts";

/**
 * Compiles the modules tsrs emitted into `dir` with React Compiler, in place, and turns their
 * JSX into calls to React's runtime. The modules must have been emitted with `--jsx preserve`:
 * the compiler has to see the JSX (compile.ts). A `.jsx` module becomes a `.js` one, and the
 * imports that named it follow.
 *
 * Fails when the compiler leaves a component or a hook out, as the check on the sources does:
 * what is published is then known to be compiled, whatever TypeScript's emit did to the source.
 *
 * @returns How many components and hooks were compiled.
 */
export async function compileLibrary(dir: string): Promise<number> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  const problems: string[] = [];
  let compiled = 0;
  for (const entry of entries) {
    if (!entry.isFile() || !/\.jsx?$/.test(entry.name)) continue;
    const file = join(entry.parentPath, entry.name);
    const result = compile(await readFile(file, "utf8"), file, "jsx");
    compiled += result.compiled;
    problems.push(...describe(relative(dir, file), result.failures));
    // `--rewriteRelativeImportExtensions` named the modules as they were emitted.
    const code = result.code.replace(
      /((?:from|import)\s*\(?\s*["']\.{1,2}\/[^"']+)\.jsx(["'])/g,
      "$1.js$2",
    );
    if (file.endsWith(".jsx")) await rm(file);
    await writeFile(file.replace(/\.jsx$/, ".js"), `${code}\n`);
  }
  if (problems.length > 0) {
    throw new Error(
      `React Compiler left out ${problems.length} of the library's components or hooks:\n  ${problems.join("\n  ")}`,
    );
  }
  return compiled;
}
