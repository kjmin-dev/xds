import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { emitCss, emitDart, emitKotlin, emitRust, emitSwift, emitTypeScript } from "./emit.ts";
import { readContract, themeModel } from "./theme-contract.ts";

const root = join(import.meta.dirname, "../../..");
const exporter = join(import.meta.dirname, "export-theme.ts");
const contract = await readContract(root);

function runExportTheme(file: string, name: string, format: string, ...extra: string[]): string {
  const stdout = execFileSync(
    process.execPath,
    [exporter, root, file, contract.version, name, format, ...extra],
    { encoding: "utf8" },
  );
  const parsed = JSON.parse(stdout) as { ok: boolean; failures: string[]; output?: string };
  assert.equal(parsed.ok, true, parsed.failures.join("\n"));
  assert.ok(parsed.output, `export-theme ${format} produced no output`);
  return parsed.output;
}

/** Collects custom property declarations (`--name: value;`) inside each CSS section. */
function cssDeclarationsBySection(css: string) {
  const props = (block: string) =>
    [...block.matchAll(/^\s*(--[\w-]+:\s*[^;]+;)/gm)].map((match) => match[1] ?? "");

  const coarse = css.match(/@media \(pointer: coarse\) \{([\s\S]*?)\n\s*\}\n\s*\}/)?.[1] ?? "";
  const prefersMore =
    css.match(/@media \(prefers-contrast: more\) \{([\s\S]*?)\n\s*\}\n\s*\}/)?.[1] ?? "";
  const dataMore = css.match(/\[data-contrast="more"\][^{]*\{([\s\S]*?)\n\s*\}/)?.[1] ?? "";
  const dataStandard = css.match(/\[data-contrast="standard"\][^{]*\{([\s\S]*?)\n\s*\}/)?.[1] ?? "";
  const baseBlock = css.split("@media (pointer: coarse)")[0] ?? css;

  return {
    base: props(baseBlock),
    coarse: props(coarse),
    prefersMore: props(prefersMore),
    dataMore: props(dataMore),
    dataStandard: props(dataStandard),
  };
}

async function evaluateDefaultThemeTs(tsSource: string): Promise<unknown> {
  const js = tsSource.replaceAll(" as const;", ";").replace(/^export type .*$/gm, "");
  const mod = (await import(
    `data:text/javascript;base64,${Buffer.from(js, "utf8").toString("base64")}`
  )) as { defaultTheme: unknown };
  return mod.defaultTheme;
}

async function assertExportMatchesCompiledTokens(themePath: string) {
  const input: unknown = JSON.parse(await readFile(themePath, "utf8"));
  const model = await themeModel(root, input, contract);

  // 1. Web CSS
  const exportedCss = runExportTheme(themePath, "brand", "css", "xds", "xds.theme");
  const compiledCss = emitCss(model).replaceAll("acme", "xds");
  const exportedCssDecls = cssDeclarationsBySection(exportedCss);
  const compiledCssDecls = cssDeclarationsBySection(compiledCss);
  assert.ok(exportedCssDecls.base.length > 100);
  assert.deepEqual(exportedCssDecls, compiledCssDecls);

  // 2. React Native TypeScript
  const exportedRn = runExportTheme(themePath, "brand", "react-native", "@xds/react-native/tokens");
  const rnJson = exportedRn.match(/^export const brandTheme: Theme = (\{[\s\S]*?\n\});$/m)?.[1];
  assert.ok(rnJson, "missing brandTheme JSON literal in React Native export");
  const compiledRn = await evaluateDefaultThemeTs(emitTypeScript(model));
  assert.deepEqual(JSON.parse(rnJson), compiledRn);

  // 3. Compose Kotlin
  const exportedKotlin = runExportTheme(
    themePath,
    "brand",
    "compose",
    "xds.consumer",
    "xds.tokens",
  );
  const kotlinValue = exportedKotlin
    .slice(exportedKotlin.indexOf("val BrandTheme: Theme = Theme("))
    .trim()
    .replaceAll("BrandLight", "DefaultLight")
    .replaceAll("BrandDark", "DefaultDark")
    .replace(/^val BrandTheme:/, "val DefaultTheme:");
  const compiledKotlin = emitKotlin(model, "xds.tokens");
  assert.ok(compiledKotlin.includes(kotlinValue), "Kotlin exported theme diverged from emitKotlin");

  // 4. GPUI Rust
  const exportedRust = runExportTheme(themePath, "brand", "gpui", "xds_ui::tokens");
  const rustTheme = exportedRust
    .match(/^pub const BRAND_THEME: Theme = Theme \{[\s\S]*?^\};$/m)?.[0]
    ?.replace("BRAND_THEME", "DEFAULT_THEME");
  const rustMore = exportedRust
    .match(/^pub const BRAND_MORE_CONTRAST: MoreContrast = MoreContrast \{[\s\S]*?^\};$/m)?.[0]
    ?.replaceAll("BRAND_MORE_CONTRAST", "DEFAULT_MORE_CONTRAST")
    .replaceAll("BRAND_THEME", "DEFAULT_THEME");
  assert.ok(rustTheme && rustMore, "missing Rust theme or more-contrast constant");
  const compiledRust = emitRust(model);
  assert.ok(compiledRust.includes(rustTheme), "Rust exported theme diverged from emitRust");
  assert.ok(
    compiledRust.includes(rustMore),
    "Rust exported more-contrast constant diverged from emitRust",
  );

  // 5. Flutter Dart
  const exportedDart = runExportTheme(themePath, "brand", "flutter", "package:xds_ui/tokens.dart");
  const dartValue = exportedDart
    .match(/^const brandTheme = ThemeTokens\([\s\S]*?^\);$/m)?.[0]
    ?.replace(/^const brandTheme =/, "const defaultTheme =");
  assert.ok(dartValue, "missing brandTheme constant in Dart export");
  const compiledDart = emitDart(model);
  assert.ok(compiledDart.includes(dartValue), "Dart exported theme diverged from emitDart");

  // 6. SwiftUI Swift
  const exportedSwift = runExportTheme(themePath, "brand", "swift", "XdsUI");
  const stripDocComments = (text: string) => text.replace(/^\/\/\/.*\n/gm, "");
  const swiftClean = stripDocComments(exportedSwift);
  const swiftStart = swiftClean.indexOf("private let brandThemeLightColors = ColorTokens(");
  const swiftEnd = swiftClean.indexOf("\n\npublic extension ThemeTokens");
  assert.ok(swiftStart >= 0 && swiftEnd > swiftStart, "missing Swift theme declarations");
  const swiftValue = swiftClean
    .slice(swiftStart, swiftEnd)
    .trim()
    .replaceAll("brandTheme", "defaultTheme");
  const compiledSwift = stripDocComments(emitSwift(model));
  assert.ok(compiledSwift.includes(swiftValue), "Swift exported theme diverged from emitSwift");
}

test("export-theme emits exact token parity with compiled tokens across all six channels for brand.json", async () => {
  await assertExportMatchesCompiledTokens(join(root, "npm/web/consumer/brand.json"));
});

test("export-theme preserves foundation, size, light/dark, and contrast overrides across all six channels", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "xds-export-parity-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const customPath = join(dir, "custom.json");
  await writeFile(
    customPath,
    `${JSON.stringify(
      {
        version: contract.version,
        preset: "forest",
        values: {
          "radius.md": { value: 10, unit: "px" },
          "glass.blur": { value: 18, unit: "px" },
          "motion.duration.fast": { value: 140, unit: "ms" },
        },
        pointer: {
          "size.control.md": { value: 38, unit: "px" },
        },
        touch: {
          "size.control.md": { value: 50, unit: "px" },
        },
        light: {
          "color.field.text": "{color.text.primary}",
        },
        dark: {
          "color.background.raised": "{color.background.surface}",
        },
      },
      null,
      2,
    )}\n`,
  );
  await assertExportMatchesCompiledTokens(customPath);
});
