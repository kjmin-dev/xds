// Checks a project variant manifest against the token contract and WCAG contrast rules:
// run by `xds check-variants` with the binary's embedded copy of this tool.
//
//   node src/check-variants.ts <project> <variants file> <cli version> [flags...]
//     --theme <theme file>   check against a custom theme file
//     --preset <name>        check against a named preset (default: project tokens / indigo)
//     --all-presets          check against every built-in preset
//     --strict               treat warnings as failures

import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadModel, type Model } from "./model.ts";
import { readContract, themeModel } from "./theme-contract.ts";
import { listThemes } from "./themes.ts";
import { checkVariants, type VariantCheckResult } from "./variants.ts";

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  let themeFile: string | undefined;
  let preset: string | undefined;
  let allPresets = false;
  let strict = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === "--theme") {
      themeFile = argv[++i];
      if (!themeFile) throw new Error("--theme requires a file path");
    } else if (arg === "--preset") {
      preset = argv[++i];
      if (!preset) throw new Error("--preset requires a preset name");
    } else if (arg === "--all-presets") {
      allPresets = true;
    } else if (arg === "--strict") {
      strict = true;
    } else {
      positional.push(arg);
    }
  }
  return { positional, themeFile, preset, allPresets, strict };
}

try {
  const { positional, themeFile, preset, allPresets, strict } = parseArgs(process.argv.slice(2));
  const [directory, file, cliVersion] = positional;
  if (!directory || !file) {
    throw new Error("expected a project directory and a variants file");
  }
  const root = resolve(directory);
  const contract = await readContract(root, cliVersion || undefined);
  const input: unknown = JSON.parse(await readFile(file, "utf8"));

  if (allPresets) {
    const presets = await listThemes(root);
    const allFailures: string[] = [];
    let lastResult: VariantCheckResult | undefined;
    for (const item of presets) {
      const model = await loadModel(
        join(root, "design/tokens"),
        join(root, "design/themes", `${item.name}.json`),
      );
      const { result } = checkVariants(input, model, contract, { strict });
      lastResult = result;
      for (const failure of result.failures) {
        allFailures.push(`[${item.name}] ${failure}`);
      }
    }
    const merged: VariantCheckResult = {
      ...(lastResult as VariantCheckResult),
      ok: allFailures.length === 0,
      failures: allFailures,
    };
    console.log(JSON.stringify(merged));
    process.exitCode = merged.ok ? 0 : 1;
  } else {
    let model: Model;
    if (themeFile) {
      const themeInput: unknown = JSON.parse(await readFile(themeFile, "utf8"));
      model = await themeModel(root, themeInput, contract);
    } else if (preset) {
      const presets = await listThemes(root);
      if (!presets.some((item) => item.name === preset)) {
        throw new Error(
          `unknown preset "${preset}"; choose ${presets.map((p) => p.name).join(", ")}`,
        );
      }
      model = await loadModel(
        join(root, "design/tokens"),
        join(root, "design/themes", `${preset}.json`),
      );
    } else {
      model = await loadModel(join(root, "design/tokens"));
    }
    const { result } = checkVariants(input, model, contract, { strict });
    console.log(JSON.stringify(result));
    process.exitCode = result.ok ? 0 : 1;
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
