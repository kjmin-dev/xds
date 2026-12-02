// Writes the tokens a theme file sets into the token files under <root>. `xds create
// --theme-file` runs it on a copy of the template's design files before it asks anything, and
// puts the files that changed into the new project, whose token build then follows them.
//
//   node src/apply-theme.ts <root> <file> <cli version>
//
// The file is checked as `xds check-theme` checks it, and nothing is written unless it passes.
// The CLI puts the ramps of the theme's preset (or of a palette file) into palette.json, as
// `xds theme` does; this writes each token the file sets into the file that holds it for its
// section, so the project's own token files say what the theme says:
//
//   light, dark      color.light.json, color.dark.json. A color both modes share in base.json
//                    is set in the mode's file, which the build lays over base.json.
//   pointer, touch   size.pointer.json, size.touch.json
//   values           base.json
//
// Prints one JSON document: the check's result and the token files that changed.

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { checkTheme, readContract, writeThemeTokens } from "./theme-contract.ts";

const [directory, file, cliVersion] = process.argv.slice(2);
try {
  if (!directory || !file) throw new Error("expected a project directory and a theme file");
  const root = resolve(directory);
  const contract = await readContract(root, cliVersion || undefined);
  const input: unknown = JSON.parse(await readFile(file, "utf8"));
  const result = await checkTheme(root, input, contract);
  const changed = result.ok ? await writeThemeTokens(root, input, contract) : [];
  console.log(JSON.stringify({ ...result, changed }));
  process.exitCode = result.ok ? 0 : 1;
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
