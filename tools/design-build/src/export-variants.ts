// Validates a project variant manifest and writes it for a target client:
// run by `xds export-variants` with the binary's embedded copy of this tool.
//
//   node src/export-variants.ts <project> <variants file> <cli version> <name> <format> [args...]
//     web          <importFrom>
//     css          [<prefix> [<layer>]]
//     react-native <importFrom>
//     compose      <package> <tokensPackage> <uiPackage>
//     flutter      <tokensLibrary> <uiLibrary>
//     gpui         <tokensPath> <uiPath>
//     swift        <uiModule>
//     a2ui         <baseCatalogFile> <catalogId>
//   Optional trailing flags: --theme <theme file> | --preset <name> | --strict

import { readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import {
  emitDartVariants,
  emitExtendedA2uiCatalog,
  emitKotlinVariants,
  emitReactNativeVariants,
  emitRustVariants,
  emitSwiftVariants,
  emitVariantsCss,
  emitWebVariants,
  manifestHasCustomTokens,
} from "./emit-variants.ts";
import { loadModel, type Model } from "./model.ts";
import { readContract, themeModel } from "./theme-contract.ts";
import { listThemes } from "./themes.ts";
import { checkVariants, type ResolvedVariantManifest } from "./variants.ts";

function splitFlags(argv: string[]) {
  const positional: string[] = [];
  let themeFile: string | undefined;
  let preset: string | undefined;
  let strict = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === "--theme") {
      themeFile = argv[++i];
      if (!themeFile) throw new Error("--theme requires a file path");
    } else if (arg === "--preset") {
      preset = argv[++i];
      if (!preset) throw new Error("--preset requires a preset name");
    } else if (arg === "--strict") {
      strict = true;
    } else {
      positional.push(arg);
    }
  }
  return { positional, themeFile, preset, strict };
}

async function emit(
  format: string,
  name: string,
  source: string,
  manifest: ResolvedVariantManifest,
  args: string[],
): Promise<string> {
  const [first, second, third] = args;
  switch (format) {
    case "web":
      if (!first) throw new Error("expected the module that exports CustomButtonVariant");
      return emitWebVariants(manifest, { source, importFrom: first });
    case "css":
      return emitVariantsCss(manifest, {
        source,
        ...(first ? { prefix: first } : {}),
        ...(second ? { layer: second } : {}),
      });
    case "react-native":
      if (!first) throw new Error("expected the module that exports CustomButtonVariant");
      return emitReactNativeVariants(manifest, { source, importFrom: first });
    case "compose":
      if (!first || !second || !third) {
        throw new Error("expected package, tokens package, and ui package");
      }
      return emitKotlinVariants(manifest, {
        name,
        source,
        packageName: first,
        tokensPackage: second,
        uiPackage: third,
      });
    case "flutter":
      if (!first || !second) throw new Error("expected tokens library and ui library");
      return emitDartVariants(manifest, {
        name,
        source,
        tokensLibrary: first,
        uiLibrary: second,
      });
    case "gpui":
      if (!first || !second) throw new Error("expected tokens path and ui path");
      return emitRustVariants(manifest, {
        source,
        tokensPath: first,
        uiPath: second,
      });
    case "swift":
      if (!first) throw new Error("expected ui module name");
      return emitSwiftVariants(manifest, { name, source, uiModule: first });
    case "a2ui": {
      if (!first || !second) throw new Error("expected base catalog path and --catalog-id");
      const baseCatalog = JSON.parse(await readFile(first, "utf8"));
      return emitExtendedA2uiCatalog(baseCatalog, manifest, second);
    }
    default:
      throw new Error(`no such format: "${format}"`);
  }
}

try {
  const { positional, themeFile, preset, strict } = splitFlags(process.argv.slice(2));
  const [directory, file, cliVersion, name, format, ...rest] = positional;
  if (!directory || !file || !name || !format) {
    throw new Error("expected a project, variants file, name, and format");
  }
  const root = resolve(directory);
  const contract = await readContract(root, cliVersion || undefined);
  const input: unknown = JSON.parse(await readFile(file, "utf8"));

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

  const { result, manifest } = checkVariants(input, model, contract, { strict });
  const output = result.ok ? await emit(format, name, basename(file), manifest, rest) : undefined;
  console.log(
    JSON.stringify({
      ...result,
      needsCss: manifestHasCustomTokens(manifest),
      ...(output !== undefined ? { output } : {}),
    }),
  );
  process.exitCode = result.ok ? 0 : 1;
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
