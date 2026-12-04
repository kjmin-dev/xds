// Generates the platform token files from design/tokens.
//
//   node src/build.ts           write the generated files
//   node src/build.ts --check   fail if the committed files are out of date (used by CI)

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { checkContrast } from "./contrast.ts";
import {
  emitCss,
  emitDart,
  emitKotlin,
  emitRust,
  emitSwift,
  emitTailwind,
  emitTypeScript,
} from "./emit.ts";
import { loadIcons } from "./icons.ts";
import { loadModel, type Model, TokenError } from "./model.ts";
import { themeContract } from "./theme-contract.ts";

const root = join(import.meta.dirname, "../../..");
const check = process.argv.includes("--check");

/** One emitter per kind of output. `design/build.json` says which to write, and where. */
const EMITTERS: Record<string, (model: Model, path: string) => string> = {
  css: emitCss,
  dart: emitDart,
  tailwind: emitTailwind,
  typescript: emitTypeScript,
  rust: emitRust,
  swift: emitSwift,
  // The package is the path below the Kotlin source root: .../kotlin/acme/tokens/Tokens.kt.
  kotlin: (model, path) =>
    emitKotlin(model, dirname(path).split("/kotlin/").at(-1)?.replaceAll("/", ".") ?? "tokens"),
};

async function main(): Promise<number> {
  const model = await loadModel(join(root, "design/tokens"));
  model.icons = await loadIcons(join(root, "design/icons"));

  const failures = checkContrast(model);
  if (failures.length > 0) {
    console.error("Contrast is too low:");
    for (const failure of failures) console.error(`  ${failure}`);
    return 1;
  }

  const config = JSON.parse(await readFile(join(root, "design/build.json"), "utf8")) as {
    contractVersion?: string;
    outputs: Record<string, string>;
  };
  const outputs: [path: string, content: string][] = [];
  // @if template
  const { releaseVersion } = await import("../../../npm/release-version.ts");
  config.contractVersion = await releaseVersion(root);
  const { releaseDocOutputs } = await import("../../../npm/release-docs.ts");
  outputs.push(...(await releaseDocOutputs(root, config.contractVersion)));
  // The A2UI catalogs are written from the component contract, not from the tokens, but they go
  // stale the same way, so the same check keeps them current.
  const { a2uiOutputs } = await import("../../../a2ui/catalog.ts");
  outputs.push(...(await a2uiOutputs(root)));
  // So are the READMEs' lists of components, which the contract also decides.
  const { readmeOutputs } = await import("../../repo/src/readme.ts");
  outputs.push(...(await readmeOutputs(root)));
  // @endif
  if (config.contractVersion) {
    const contract = themeContract(model, config.contractVersion);
    outputs.push(["design/theme-contract.json", `${JSON.stringify(contract, null, 2)}\n`]);
  }
  for (const [kind, path] of Object.entries(config.outputs)) {
    const emit = EMITTERS[kind];
    if (!emit) {
      console.error(`design/build.json: "${kind}" is not an output this tool can write.`);
      console.error(`  It can write: ${Object.keys(EMITTERS).join(", ")}`);
      return 1;
    }
    outputs.push([path, emit(model, path)]);
  }

  const stale: string[] = [];
  for (const [path, content] of outputs) {
    const file = join(root, path);
    const current = await readFile(file, "utf8").catch(() => undefined);
    if (current === content) continue;
    stale.push(path);
    if (!check) {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, content);
    }
  }

  const summary = `${model.colors.length} colors, ${model.sizes.length} sizes, ${model.values.length} other tokens, ${model.icons.length} icons`;
  if (check && stale.length > 0) {
    console.error(`Generated token files are out of date (${summary}):`);
    for (const path of stale) console.error(`  ${path}`);
    console.error("Run `mise run tokens` and commit the result.");
    return 1;
  }
  const verb = check
    ? "up to date"
    : stale.length > 0
      ? `wrote ${stale.length} files`
      : "no changes";
  console.log(`tokens: ${summary}, ${verb}`);
  return 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  if (!(error instanceof TokenError)) throw error;
  console.error(`Invalid token in ${relative(process.cwd(), join(root, "design/tokens"))}:`);
  console.error(`  ${error.message}`);
  process.exitCode = 1;
}
