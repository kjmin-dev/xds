// Checks a theme file and writes it for a client: run by `xds export-theme`, with the binary's
// embedded copy of this tool when it runs outside a project.
//
//   node src/export-theme.ts <project> <file> <cli version> <name> css [<prefix> [<layer>]]
//   node src/export-theme.ts <project> <file> <cli version> <name> compose <package> <tokens package>
//   node src/export-theme.ts <project> <file> <cli version> <name> react-native <module>
//   node src/export-theme.ts <project> <file> <cli version> <name> gpui <tokens path>
//   node src/export-theme.ts <project> <file> <cli version> <name> flutter <tokens library>
//   node src/export-theme.ts <project> <file> <cli version> <name> swift <tokens module>
//
// `css` writes a stylesheet for the web; `compose` a Kotlin file with the theme as a value for
// the Compose components; `react-native` a TypeScript module with the theme as a value for the
// React Native components, typed by the `Theme` that <module> exports; `gpui` a Rust file with
// the theme as a constant for the GPUI components, typed by the `Theme` at <tokens path>;
// `flutter` a Dart file with the theme as a constant for the Flutter components, typed by the
// `ThemeTokens` of <tokens library>. Prints one JSON document: the check's result, with a warning
// for each override of a deprecated token, and, when it passes, what was written for the client.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { checkContrast } from "./contrast.ts";
import {
  emitDartTheme,
  emitKotlinTheme,
  emitRustTheme,
  emitSwiftTheme,
  emitThemeCss,
  emitTypeScriptTheme,
} from "./emit.ts";
import type { Model } from "./model.ts";
import {
  deprecationWarnings,
  reactNativeFonts,
  readContract,
  themeModel,
} from "./theme-contract.ts";
import { checkVariants } from "./variants.ts";

const rawArgv = process.argv.slice(2);
const positional: string[] = [];
let variantsFile: string | undefined;
for (let i = 0; i < rawArgv.length; i++) {
  const arg = rawArgv[i] as string;
  if (arg === "--variants") {
    variantsFile = rawArgv[++i];
    if (!variantsFile) throw new Error("--variants requires a file path");
  } else {
    positional.push(arg);
  }
}
const [directory, file, cliVersion, name, format, first, second] = positional;

function emit(model: Model, source: string, input: unknown): string {
  switch (format) {
    case "css":
      return emitThemeCss(model, {
        name: name ?? "",
        source,
        ...(first ? { prefix: first } : {}),
        ...(second ? { layer: second } : {}),
      });
    case "compose":
      if (!first || !second) throw new Error("expected a package and the tokens' package");
      return emitKotlinTheme(model, {
        name: name ?? "",
        source,
        packageName: first,
        tokensPackage: second,
      });
    case "react-native":
      if (!first) throw new Error("expected the module that exports the Theme type");
      return emitTypeScriptTheme(model, {
        name: name ?? "",
        source,
        importFrom: first,
        fonts: reactNativeFonts(input),
      });
    case "gpui":
      if (!first) throw new Error("expected the path of the token types");
      return emitRustTheme(model, { name: name ?? "", source, tokensPath: first });
    case "flutter":
      if (!first) throw new Error("expected the library of the token types");
      return emitDartTheme(model, { name: name ?? "", source, tokensLibrary: first });
    case "swift":
      if (!first) throw new Error("expected the module of the token types");
      return emitSwiftTheme(model, { name: name ?? "", source, tokensModule: first });
    default:
      throw new Error(`no such format: "${format}"`);
  }
}

try {
  if (!directory || !file || !name) throw new Error("expected a project, a theme file and a name");
  const root = resolve(directory);
  const contract = await readContract(root, cliVersion || undefined);
  const input: unknown = JSON.parse(await readFile(file, "utf8"));
  const model = await themeModel(root, input, contract);
  const failures = checkContrast(model);
  const warnings = deprecationWarnings(input, contract);
  const projectVariants = join(root, "design/variants.json");
  const variantPath = variantsFile ?? (existsSync(projectVariants) ? projectVariants : undefined);
  if (variantPath) {
    const variantInput: unknown = JSON.parse(await readFile(variantPath, "utf8"));
    const { result } = checkVariants(variantInput, model, contract);
    failures.push(...result.failures);
    warnings.push(...result.warnings);
  }
  const ok = failures.length === 0;
  const output = ok ? emit(model, basename(file), input) : undefined;
  console.log(
    JSON.stringify({
      version: contract.version,
      ok,
      failures,
      ...(warnings.length > 0 ? { warnings } : {}),
      output,
    }),
  );
  process.exitCode = ok ? 0 : 1;
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
