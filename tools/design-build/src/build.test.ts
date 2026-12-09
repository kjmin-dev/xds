import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkContrast, contrastRatio, floor2 } from "./contrast.ts";
import {
  emitCss,
  dartThemeConstant,
  emitDart,
  emitDartTheme,
  emitKotlin,
  emitKotlinTheme,
  emitRust,
  emitRustTheme,
  emitSwift,
  emitSwiftTheme,
  emitTailwind,
  emitThemeCss,
  emitTypeScript,
  emitTypeScriptIcons,
  emitTypeScriptIconsAll,
  emitTypeScriptTheme,
  rustThemeConstant,
  swiftThemeConstant,
} from "./emit.ts";
import { loadModel, type Model, type Rgba, TokenError } from "./model.ts";
import { listThemes } from "./themes.ts";

const root = join(import.meta.dirname, "../../..");
const tokensDir = join(root, "design/tokens");

const srgb = (components: number[], extra: object = {}) => ({
  $type: "color",
  $value: { colorSpace: "srgb", components, ...extra },
});

/**
 * Writes a minimal token set, with `base` as base.json, and loads it. `extra` adds more files,
 * such as the palette or the size files.
 */
async function loadWith(
  base: object,
  dark: object = { color: { ink: srgb([1, 1, 1]) } },
  extra: Record<string, object> = {},
) {
  const dir = await mkdtemp(join(tmpdir(), "acme-tokens-"));
  for (const [name, content] of Object.entries(extra)) {
    await writeFile(join(dir, name), JSON.stringify(content));
  }
  await writeFile(join(dir, "base.json"), JSON.stringify(base));
  await writeFile(
    join(dir, "color.light.json"),
    JSON.stringify({ color: { ink: srgb([0, 0, 0]) } }),
  );
  await writeFile(join(dir, "color.dark.json"), JSON.stringify(dark));
  return loadModel(dir);
}

test("the committed tokens load and pass every contrast check", async () => {
  const model = await loadModel(tokensDir);
  assert.ok(model.colors.length > 0);
  assert.deepEqual(checkContrast(model), []);
});

test("every theme passes every contrast check", async () => {
  const themes = await listThemes(root);
  assert.ok(themes.length > 1);
  for (const theme of themes) {
    const model = await loadModel(tokensDir, join(root, "design/themes", `${theme.name}.json`));
    assert.deepEqual(checkContrast(model), [], theme.name);
  }
});

test("the committed palette is one of the themes", async () => {
  const palette = JSON.parse(await readFile(join(tokensDir, "palette.json"), "utf8")).palette;
  const values = (ramp: Record<string, { $value?: { hex: string } }>) =>
    Object.values(ramp).flatMap((token) => (token.$value ? [token.$value.hex] : []));
  const themes = await listThemes(root);
  assert.ok(
    themes.some(
      (theme) =>
        JSON.stringify(values(theme.palette.accent as never)) ===
          JSON.stringify(values(palette.accent)) &&
        JSON.stringify(values(theme.palette.neutral as never)) ===
          JSON.stringify(values(palette.neutral)),
    ),
  );
});

test("an alias to a token that does not exist is rejected", async () => {
  const base = { color: { text: { $type: "color", $value: "{palette.ink.900}" } } };
  await assert.rejects(
    loadWith(base),
    /color\.text: refers to \{palette\.ink\.900\}, which does not exist/,
  );
});

test("an alias that leads back to itself is rejected", async () => {
  const base = {
    color: {
      $type: "color",
      a: { $value: "{color.b}" },
      b: { $value: "{color.a}" },
    },
  };
  await assert.rejects(loadWith(base), /refers to itself/);
});

test("a low-contrast pairing is reported with its mode", async () => {
  const model = await loadModel(tokensDir);
  const colors = model.colors.map((token) =>
    token.path.join(".") === "text.secondary"
      ? { ...token, light: { r: 240, g: 240, b: 240, a: 1 } }
      : token,
  );
  const failures = checkContrast({ ...model, colors });
  // Every pairing that draws secondary text fails, and only in the mode that was changed.
  assert.ok(failures.length > 0 && failures.every((failure) => failure.includes("(light)")));
  assert.match(
    failures[0] ?? "",
    /^text\.secondary on background\.base \(light\): 1\.\d\d:1, needs 4\.5:1$/,
  );
});

test("glass tints must carry text on both extremes of the backdrop", async () => {
  const model = await loadModel(tokensDir);
  const colors = model.colors.map((token) =>
    token.path[0] === "glass" && token.path[1]?.startsWith("tint")
      ? { ...token, light: { ...token.light, a: 0 }, dark: { ...token.dark, a: 0 } }
      : token,
  );
  const failures = checkContrast({ ...model, colors }).join("\n");
  for (const pair of ["glass.foreground on glass.tint", "text.secondary on glass.tint-strong"]) {
    assert.ok(failures.includes(`${pair} over rgb(0 0 0) (light)`));
    assert.ok(failures.includes(`${pair} over rgb(255 255 255) (dark)`));
  }
});

test("a bright glass edge can hide the sheet handle even when its tint passes", async () => {
  const model = await loadModel(tokensDir);
  const colors = model.colors.map((token) =>
    token.path.join(".") === "glass.highlight"
      ? { ...token, dark: { ...token.dark, a: 0.2 } }
      : token,
  );
  const failures = checkContrast({ ...model, colors });
  assert.ok(
    failures.some((line) =>
      line.startsWith(
        "sheet.handle on glass.highlight over glass.tint-strong over scrim over rgb(255 255 255) (dark)",
      ),
    ),
  );
  assert.ok(failures.every((line) => line.includes("glass.highlight")));
});

test("more contrast is checked too, and may not lower a pair's contrast", async () => {
  const model = await loadModel(tokensDir);
  const lower = (color: Rgba) => ({ ...color, r: 200, g: 200, b: 200 });
  const colors = model.colors.map((token) =>
    token.path.join(".") === "text.secondary"
      ? { ...token, more: { light: lower(token.light), dark: token.dark } }
      : token,
  );
  const failures = checkContrast({ ...model, colors });
  assert.ok(failures.length > 0);
  assert.ok(failures.every((failure) => failure.includes("(light, more contrast)")));

  // A pair that still passes at more contrast, but with less than it has at the standard: the
  // tertiary gray, which is lighter, for secondary text.
  const tertiary = { r: 110, g: 110, b: 121, a: 1 };
  const weaker = model.colors.map((token) =>
    token.path.join(".") === "text.secondary"
      ? { ...token, more: { light: tertiary, dark: token.more?.dark ?? token.dark } }
      : token,
  );
  const lessThan = checkContrast({ ...model, colors: weaker });
  assert.ok(lessThan.every((failure) => failure.startsWith("text.secondary on ")));
  assert.ok(
    lessThan.some((failure) =>
      /^text\.secondary on background\.surface \(light, more contrast\): \d\.\d\d:1, less than the \d\.\d\d:1 of the standard contrast$/.test(
        failure,
      ),
    ),
  );
});

test("more contrast changes only colors that its mode has", async () => {
  const ink = { color: { ink: srgb([0.2, 0.2, 0.2]) } };
  const model = await loadWith({}, undefined, { "color.light.contrast.json": ink });
  const token = model.colors.find((color) => color.path.join(".") === "ink");
  assert.deepEqual(token?.more?.light, { r: 51, g: 51, b: 51, a: 1 });
  assert.deepEqual(token?.more?.dark, token?.dark);
  await assert.rejects(
    loadWith({}, undefined, { "color.dark.contrast.json": { color: { paper: srgb([1, 1, 1]) } } }),
    /may only change a token of color\.dark\.json/,
  );
});

test("a failing ratio is rounded down, so it never prints as the minimum it misses", () => {
  assert.equal(floor2(4.496), "4.49");
  assert.equal(floor2(4.5), "4.50");
  assert.equal(floor2(21), "21.00");
});

test("contrast ratio matches the WCAG reference values", () => {
  const black = { r: 0, g: 0, b: 0, a: 1 };
  const white = { r: 255, g: 255, b: 255, a: 1 };
  assert.equal(contrastRatio(black, white), 21);
  assert.equal(contrastRatio(white, white), 1);
});

test("a color outside sRGB is rejected", async () => {
  const base = {
    color: {
      wide: { $type: "color", $value: { colorSpace: "display-p3", components: [1, 0, 0] } },
    },
  };
  await assert.rejects(loadWith(base), (error: unknown) => {
    assert.ok(error instanceof TokenError);
    assert.match(error.message, /^color\.wide: color space "display-p3" is not supported/);
    return true;
  });
});

test("a hex that disagrees with the components is rejected", async () => {
  const base = { color: { off: srgb([1, 0, 0], { hex: "#00ff00" }) } };
  await assert.rejects(
    loadWith(base),
    /hex #00ff00 does not match the components, which give #ff0000/,
  );
});

test("an inset shadow is rejected", async () => {
  const px = (value: number) => ({ value, unit: "px" });
  const shadow = {
    $type: "shadow",
    $value: {
      color: srgb([0, 0, 0]).$value,
      offsetX: px(0),
      offsetY: px(1),
      blur: px(2),
      spread: px(0),
      inset: true,
    },
  };
  await assert.rejects(
    loadWith({ shadow: { pressed: shadow } }),
    /inset shadows are not supported/,
  );
});

test("a color missing from one mode is rejected", async () => {
  await assert.rejects(
    loadWith({}, { color: {} }),
    /color\.ink: is defined for light mode but not for dark mode/,
  );
});

test("palette colors resolve through aliases but are not emitted", async () => {
  const palette = { palette: { ink: { 900: srgb([0, 0, 0]) } } };
  const base = { color: { text: { $type: "color", $value: "{palette.ink.900}" } } };
  const model = await loadWith(base, undefined, { "palette.json": palette });
  assert.deepEqual(
    model.colors.map((token) => token.path.join(".")),
    ["text", "ink"],
  );
  assert.deepEqual(model.colors[0]?.light, { r: 0, g: 0, b: 0, a: 1 });
  assert.doesNotMatch(emitCss(model) + emitTypeScript(model) + emitRust(model), /palette/i);
});

test("the committed palette never reaches the generated files", async () => {
  const model = await loadModel(tokensDir);
  assert.equal(
    model.colors.some((token) => token.path[0] === "palette"),
    false,
  );
});

const px = (value: number) => ({ $type: "dimension", $value: { value, unit: "px" } });

test("a size must exist for both input modes", async () => {
  await assert.rejects(
    loadWith({}, undefined, {
      "size.pointer.json": { size: { control: px(36) } },
      "size.touch.json": { size: {} },
    }),
    /size\.control: is defined for pointer mode but not for touch mode/,
  );
});

test("a typography token resolves its parts", async () => {
  const base = {
    font: { size: { md: px(16) }, weight: { bold: { $type: "fontWeight", $value: 700 } } },
    typography: {
      title: {
        $type: "typography",
        $value: {
          fontFamily: ["Pretendard", "sans-serif"],
          fontSize: "{font.size.md}",
          fontWeight: "{font.weight.bold}",
          lineHeight: 1.25,
          letterSpacing: { value: -0.2, unit: "px" },
        },
      },
    },
  };
  const model = await loadWith(base);
  const title = model.values.find((token) => token.path.join(".") === "typography.title");
  assert.deepEqual(title?.value, {
    kind: "typography",
    typography: {
      families: ["Pretendard", "sans-serif"],
      sizePx: 16,
      weight: 700,
      lineHeight: 1.25,
      letterSpacingPx: -0.2,
    },
  });
});

const sample: Model = {
  colors: [
    {
      path: ["text", "on-accent"],
      description: "Text on accent.",
      light: { r: 255, g: 255, b: 255, a: 1 },
      dark: { r: 16, g: 16, b: 20, a: 0.5 },
    },
    {
      path: ["overlay", "surface"],
      light: { r: 16, g: 16, b: 20, a: 0.72 },
      dark: { r: 16, g: 16, b: 20, a: 0.72 },
    },
  ],
  values: [
    { path: ["radius", "md"], value: { kind: "dimension", px: 10 } },
    { path: ["font", "line-height", "tight"], value: { kind: "number", value: 1.25 } },
    { path: ["motion", "duration", "fast"], value: { kind: "duration", ms: 120 } },
    { path: ["font", "size", "md"], value: { kind: "dimension", px: 16 } },
    {
      path: ["typography", "body"],
      value: {
        kind: "typography",
        typography: {
          families: ["Pretendard"],
          sizePx: 15,
          weight: 400,
          lineHeight: 1.5,
          letterSpacingPx: 0,
        },
      },
    },
  ],
  sizes: [{ path: ["control", "md"], pointer: 36, touch: 48 }],
};

test("CSS follows the color scheme only where the modes differ", () => {
  const css = emitCss(sample);
  assert.match(css, /--acme-color-text-on-accent: light-dark\(#ffffff, rgb\(16 16 20 \/ 0\.5\)\);/);
  assert.match(css, /--acme-color-overlay-surface: rgb\(16 16 20 \/ 0\.72\);/);
  assert.match(css, /--acme-radius-md: 10px;/);
});

test("CSS gives more contrast to the system's setting and to data-contrast", () => {
  const [first, ...rest] = sample.colors;
  assert.ok(first);
  const more = { light: { r: 0, g: 0, b: 0, a: 1 }, dark: { r: 255, g: 255, b: 255, a: 1 } };
  const css = emitCss({ ...sample, colors: [{ ...first, more }, ...rest] });
  const name = `--acme-color-${first.path.join("-")}`;
  assert.match(
    css,
    new RegExp(
      `@media \\(prefers-contrast: more\\) \\{\\n {2}:root \\{\\n {4}${name}: light-dark\\(#000000, #ffffff\\);\\n {2}\\}`,
    ),
  );
  assert.match(
    css,
    new RegExp(
      `\\[data-contrast="more"\\] \\{\\n {2}${name}: light-dark\\(#000000, #ffffff\\);\\n\\}`,
    ),
  );
  assert.match(css, new RegExp(`\\[data-contrast="standard"\\] \\{\\n {2}${name}: `));
  // Only the tokens more contrast changes are written again.
  assert.equal(css.split(`${name}:`).length - 1, 4);
  assert.doesNotMatch(emitCss(sample), /prefers-contrast/);
});

test("CSS switches sizes on the input device and spells out text styles", () => {
  const css = emitCss(sample);
  assert.match(css, /:root \{[^}]*--acme-size-control-md: 36px;/);
  assert.match(
    css,
    /@media \(pointer: coarse\) \{\n {2}:root \{\n {4}--acme-size-control-md: 48px;/,
  );
  assert.match(css, /--acme-typography-body-size: 15px;\n {2}--acme-typography-body-weight: 400;/);
  assert.match(css, /--acme-typography-body-line-height: 1\.5;/);
});

test("the Tailwind theme is namespaced and skips groups without a utility", () => {
  const theme = emitTailwind(sample);
  assert.match(theme, /--color-acme-overlay-surface: var\(--acme-color-overlay-surface\);/);
  assert.match(theme, /--radius-acme-md: var\(--acme-radius-md\);/);
  assert.match(theme, /--leading-acme-tight: var\(--acme-font-line-height-tight\);/);
  assert.doesNotMatch(theme, /duration/);
  // A text role is one utility; a raw font size is none.
  assert.match(theme, /--text-acme-body: var\(--acme-typography-body-size\);/);
  assert.match(theme, /--text-acme-body--line-height: var\(--acme-typography-body-line-height\);/);
  assert.doesNotMatch(theme, /--text-acme-md/);
  assert.match(theme, /--spacing-acme-control-md: var\(--acme-size-control-md\);/);
});

test("TypeScript uses camelCase keys and plain numbers", () => {
  const source = emitTypeScript(sample);
  assert.match(source, /"textOnAccent": "rgba\(16, 16, 20, 0\.5\)"/);
  assert.match(source, /export const font = \{\n {2}"lineHeight": \{\n {4}"tight": 1\.25/);
  assert.match(source, /"fast": 120/);
  // React Native wants the line height in pixels: 15 * 1.5, rounded.
  assert.match(source, /"body": \{\n {4}"fontSize": 15,\n {4}"lineHeight": 23,/);
  assert.match(source, /export const size = \{\n {2}"pointer": \{\n {4}"controlMd": 36/);
});

test("Kotlin gets Compose types, one class per group, and the tokens as the default theme", () => {
  const source = emitKotlin(sample, "acme.tokens");
  assert.match(source, /^\/\/ Generated.*\n\npackage acme\.tokens\n/);
  assert.match(source, /\/\*\* Text on accent\. \*\/\n {4}val textOnAccent: Color/);
  assert.match(
    source,
    /private object DefaultDarkColors : Colors \{\n {4}override val textOnAccent = Color\(0x80101014\)/,
  );
  assert.match(source, /"text-on-accent" to textOnAccent,/);
  assert.match(source, /class RadiusTokens\(\n {4}val md: Dp,/);
  assert.match(source, /\n {4}radius = RadiusTokens\(\n {8}md = 10\.dp,/);
  // Type sizes are sp, so they follow the system text size.
  assert.match(source, /\n {8}sizeMd = 16\.sp,/);
  assert.match(source, /\n {8}durationFast = 120,/);
  assert.match(source, /\n {8}body = TextStyle\(fontSize = 15\.sp, lineHeight = 23\.sp, /);
  assert.match(source, /\n {4}touch = Sizes\(\n {8}controlMd = 48\.dp,/);
  assert.match(
    source,
    /class Theme\(\n {4}val light: Colors,\n {4}val dark: Colors,\n {4}val pointer: Sizes,/,
  );
  assert.match(source, /val DefaultTheme: Theme = Theme\(\n {4}light = DefaultLightColors,/);
  // Components read a group from the theme in effect.
  assert.match(
    source,
    /val Radius: RadiusTokens\n {4}@Composable @ReadOnlyComposable get\(\) = LocalTheme\.current\.radius/,
  );
});

test("a theme as a Kotlin file has the default theme's shape, under its own name", async () => {
  const model = await loadModel(tokensDir, join(root, "design/themes/ocean.json"));
  const kotlin = emitKotlinTheme(model, {
    name: "ocean-2",
    source: "ocean.json",
    packageName: "com.example.themes",
    tokensPackage: "xds.tokens",
  });
  assert.match(
    kotlin,
    /^\/\/ Generated by xds from ocean\.json\. Do not edit\.\n\npackage com\.example\.themes\n/,
  );
  assert.match(kotlin, /\nimport xds\.tokens\.SpaceTokens\n/);
  assert.match(kotlin, /\nval Ocean2Theme: Theme = Theme\(\n {4}light = Ocean2LightColors,/);
  // Every value the default theme sets, in the same order: nothing is left out.
  const assignments = (text: string) =>
    [...text.slice(text.indexOf("Theme = Theme(")).matchAll(/^ {4,8}(\w+) = /gm)].map((m) => m[1]);
  const project = emitKotlin(model, "acme.tokens");
  assert.deepEqual(
    assignments(kotlin),
    assignments(project.slice(0, project.indexOf("\nval Space"))),
  );
  assert.throws(
    () =>
      emitKotlinTheme(model, { name: "x", source: "x", packageName: "com.2x", tokensPackage: "a" }),
    TokenError,
  );
});

test("a theme as a TypeScript module has the default theme's groups, under its own name", async () => {
  const model = await loadModel(tokensDir, join(root, "design/themes/ocean.json"));
  const module = emitTypeScriptTheme(model, {
    name: "ocean-2",
    source: "ocean.json",
    importFrom: "@xds/react-native",
  });
  assert.match(module, /^\/\/ Generated by xds from ocean\.json\. Do not edit\.\n/);
  assert.match(module, /\nimport type \{ Theme \} from "@xds\/react-native";\n/);
  const value = module.slice(module.indexOf("export const ocean2Theme: Theme = ") + 34, -2);
  const parsed = JSON.parse(value) as Record<string, unknown>;
  // The same groups, in the same order, as the default theme the token build writes.
  const project = emitTypeScript(model);
  const groups = project.match(/export const defaultTheme = \{ (.*) \} as const;/)?.[1];
  assert.deepEqual(Object.keys(parsed).join(", "), groups);
  assert.equal((parsed.radius as { md: number }).md, 10);
  assert.doesNotMatch(module, /Fonts/);
  // A theme file's fonts for React Native are written beside the theme, as the provider takes them.
  const withFonts = emitTypeScriptTheme(model, {
    name: "ocean-2",
    source: "ocean.json",
    importFrom: "@xds/react-native",
    fonts: { regular: "Inter_400Regular", bold: "Inter_700Bold" },
  });
  assert.ok(withFonts.startsWith(module.slice(0, -1)));
  assert.match(
    withFonts,
    /\nexport const ocean2Fonts = \{\n {2}"regular": "Inter_400Regular",\n {2}"bold": "Inter_700Bold"\n\} as const;\n$/,
  );
  assert.throws(
    () => emitTypeScriptTheme(model, { name: "Ocean", source: "x", importFrom: "a" }),
    TokenError,
  );
});

test("Rust gets one struct field per color and the default theme as a value", () => {
  const source = emitRust(sample);
  assert.match(source, /\/\/\/ Text on accent\.\n {4}pub text_on_accent: Color,/);
  assert.match(source, /text_on_accent: Color::rgba\(16, 16, 20, 0\.5\),/);
  assert.match(source, /pub const fn entries\(&self\) -> \[\(&'static str, Color\); 2\]/);
  assert.match(source, /\("text-on-accent", self\.text_on_accent\),/);
  assert.match(source, /pub struct RadiusTokens \{\n {4}pub md: f32,\n\}/);
  assert.match(source, /\n {4}pub radius: RadiusTokens,\n/);
  assert.match(source, /pub const DEFAULT_THEME: Theme = Theme \{\n {4}light: Colors \{\n/);
  assert.match(source, /\n {4}radius: RadiusTokens \{\n {8}md: 10\.0,\n {4}\},/);
  assert.match(source, /\n {8}duration_fast: Duration::from_millis\(120\),/);
  assert.match(source, /\n {8}body: Typography \{ size: 15\.0, /);
  assert.match(source, /\n {4}touch: Sizes \{\n {8}control_md: 48\.0,/);
});

test("a theme as a Rust constant has the default theme's fields, under its own name", async () => {
  const model = await loadModel(tokensDir, join(root, "design/themes/ocean.json"));
  const rust = emitRustTheme(model, {
    name: "ocean-2",
    source: "ocean.json",
    tokensPath: "xds_ui::tokens",
  });
  assert.match(
    rust,
    /^\/\/ Generated by xds from ocean\.json\. Do not edit\.\n\nuse std::time::Duration;\n/,
  );
  assert.match(
    rust,
    /\nuse xds_ui::tokens::\{BorderTokens, Color, Colors, .*, SpaceTokens, Theme, .*\};\n/,
  );
  assert.match(rust, /\npub const OCEAN2_THEME: Theme = Theme \{\n {4}light: Colors \{/);
  // Every value the default theme sets, in the same order: nothing is left out.
  const fields = (text: string) =>
    [...text.slice(text.indexOf(": Theme = Theme {")).matchAll(/^ {4,8}(\w+): /gm)].map(
      (m) => m[1],
    );
  const project = emitRust(model);
  assert.deepEqual(fields(rust), fields(project.slice(0, project.indexOf("\npub enum Icon"))));
  assert.equal(rustThemeConstant("brand"), "BRAND_THEME");
  assert.equal(rustThemeConstant("brand-theme"), "BRAND_THEME_THEME");
  assert.equal(rustThemeConstant("v1-2"), "V1_2_THEME");
  assert.throws(
    () => emitRustTheme(model, { name: "x", source: "x", tokensPath: "xds-ui::tokens" }),
    TokenError,
  );
});

test("Dart emits both color modes, touch and pointer sizes, and the default theme as a value", async () => {
  const model = await loadModel(tokensDir);
  const out = emitDart(model);
  assert.match(out, /\nconst defaultTheme = ThemeTokens\(\n {2}light: ColorTokens\(\n/);
  assert.match(out, /\n {2}dark: ColorTokens\(\n/);
  assert.match(out, /glassTint: Color\(0xB8FFFFFF\)/);
  assert.match(out, /\n {2}touch: SizeTokens\(\n/);
  assert.match(out, /\n {2}pointer: SizeTokens\(\n/);
  assert.match(out, /\n {2}glass: GlassTokens\(\n {4}blur: 12,\n {4}saturation: 1\.8,\n/);
  assert.match(out, /final class SpaceTokens \{\n {2}const SpaceTokens\(\{\n/);
  assert.match(out, /\n {2}final double s0_5;\n/);
  assert.match(out, /\n {2}final SpaceTokens space;\n/);
  assert.doesNotMatch(out, /static const/);
});

test("a theme as a Dart constant has the default theme's fields, under its own name", async () => {
  const model = await loadModel(tokensDir, join(root, "design/themes/ocean.json"));
  const dart = emitDartTheme(model, {
    name: "ocean-2",
    source: "ocean.json",
    tokensLibrary: "package:xds_ui/tokens.dart",
  });
  assert.match(dart, /^\/\/ Generated by xds from ocean\.json\. Do not edit\.\n/);
  assert.match(dart, /\nimport 'package:xds_ui\/tokens\.dart';\n/);
  assert.match(dart, /\nconst ocean2Theme = ThemeTokens\(\n {2}light: ColorTokens\(/);
  // Every value the default theme sets, in the same order: nothing is left out.
  const fields = (text: string) =>
    [...text.slice(text.indexOf(" = ThemeTokens(")).matchAll(/^ {2,4}(\w+): /gm)].map((m) => m[1]);
  const project = emitDart(model);
  assert.deepEqual(fields(dart), fields(project.slice(0, project.indexOf("\nenum IconName"))));
  assert.equal(dartThemeConstant("brand"), "brandTheme");
  assert.equal(dartThemeConstant("v1-2"), "v1_2Theme");
  assert.throws(
    () => emitDartTheme(model, { name: "x", source: "x", tokensLibrary: "xds_ui/tokens.dart" }),
    TokenError,
  );
});

test("emitSwift writes sRGB colors, keywords escaped, and emitSwiftTheme matches every field", async () => {
  const model = await loadModel(tokensDir, join(root, "design/themes/ocean.json"));
  const swift = emitSwift({
    ...model,
    icons: [{ name: "repeat", paths: ["M0 0h24"] }],
  });
  assert.match(swift, /public struct ColorTokens: Sendable, Equatable/);
  assert.match(swift, /srgb\(0x[0-9a-f]{6}/);
  assert.match(swift, /case `repeat` = "repeat"/);
  assert.match(swift, /public let defaultTheme = ThemeTokens\(/);
  const exported = emitSwiftTheme(model, {
    name: "ocean-2",
    source: "ocean.json",
    tokensModule: "XdsUI",
  });
  assert.match(exported, /^\/\/ Generated by xds from ocean\.json\. Do not edit\.\n/);
  assert.match(exported, /\nimport XdsUI\n/);
  assert.match(exported, /\npublic let ocean2Theme = ThemeTokens\(/);
  assert.match(exported, /static let ocean2 = ocean2Theme/);
  assert.equal(swiftThemeConstant("brand"), "brandTheme");
  assert.equal(swiftThemeConstant("v1-2"), "v1_2Theme");
  assert.throws(
    () => emitSwiftTheme(model, { name: "x", source: "x", tokensModule: "Xds UI" }),
    TokenError,
  );
});

test("a deprecated token is marked as deprecated on every platform", () => {
  const [onAccent, surface] = sample.colors as [Model["colors"][0], Model["colors"][0]];
  const deprecated: Model = {
    ...sample,
    colors: [{ ...onAccent, deprecated: "Use overlay.surface." }, surface],
    sizes: sample.sizes.map((token) => ({ ...token, deprecated: true as const })),
  };
  assert.match(
    emitCss(deprecated),
    /\/\* Deprecated: Use overlay\.surface\. \*\/\n {2}--acme-color-text-on-accent:/,
  );
  assert.match(
    emitCss(deprecated),
    /\/\* Deprecated: This token is deprecated\. \*\/\n {2}--acme-size-control-md: 36px;/,
  );
  assert.match(
    emitTypeScript(deprecated),
    /\/\*\* @deprecated Use overlay\.surface\. \*\/\n {4}"textOnAccent"/,
  );
  assert.match(
    emitTypeScript(deprecated),
    /"pointer": \{\n {4}\/\*\* @deprecated This token is deprecated\. \*\/\n {4}"controlMd": 36/,
  );
  const kotlin = emitKotlin(deprecated, "acme.tokens");
  assert.match(kotlin, /^@file:Suppress\("DEPRECATION", "OVERRIDE_DEPRECATION"\)$/m);
  assert.match(kotlin, /@Deprecated\("Use overlay\.surface\."\)\n {4}val textOnAccent: Color/);
  const rust = emitRust(deprecated);
  assert.match(
    rust,
    /#\[deprecated\(note = "Use overlay\.surface\."\)\]\n {4}pub text_on_accent: Color,/,
  );
  assert.match(rust, /#\[expect\(deprecated, reason = "[^"]+"\)\]\npub const DEFAULT_THEME/);
  assert.match(
    emitDart(deprecated),
    /@Deprecated\("Use overlay\.surface\."\)\n {2}final Color textOnAccent;/,
  );
  assert.match(
    emitSwift(deprecated),
    /@available\(\*, deprecated, message: "Use overlay\.surface\."\)\n {4}public let textOnAccent: Color/,
  );
  // Nothing at all while no token is deprecated, so the generated files do not change.
  for (const source of [
    emitCss(sample),
    emitTypeScript(sample),
    emitKotlin(sample, "acme.tokens"),
    emitRust(sample),
    emitDart(sample),
    emitSwift(sample),
  ]) {
    assert.doesNotMatch(source, /deprecat/i);
  }
});

test("a theme stylesheet sets every token on the elements that name the theme", async () => {
  const model = await loadModel(tokensDir, join(root, "design/themes/ocean.json"));
  const css = emitThemeCss(model, {
    name: "ocean",
    source: "ocean.json",
    prefix: "xds",
    layer: "xds.theme",
  });
  assert.ok(
    css.includes(
      '@layer xds.theme {\n  :root[data-xds-theme="ocean"],\n  [data-xds-theme="ocean"] {\n',
    ),
  );
  assert.doesNotMatch(css, /acme/);
  // The same declarations as the project's token file, renamed: nothing is left out.
  const declarations = (text: string) =>
    [...text.matchAll(/^\s+(--[\w-]+): (.+);$/gm)].map((m) => `${m[1]}: ${m[2]}`);
  assert.deepEqual(declarations(css), declarations(emitCss(model).replaceAll("--acme-", "--xds-")));
  const unlayered = emitThemeCss(model, { name: "ocean", source: "ocean.json" });
  assert.ok(unlayered.includes('\n:root[data-acme-theme="ocean"],\n'));
  assert.doesNotMatch(unlayered, /@layer/);
  assert.throws(() => emitThemeCss(model, { name: "Ocean Blue", source: "x" }), TokenError);
});

test("emitTypeScriptIcons and emitTypeScriptIconsAll split icon glyphs from tokens.ts", async () => {
  const model = {
    ...(await loadModel(tokensDir)),
    icons: [
      { name: "arrow-right", paths: ["M5 12h14"] },
      { name: "share-2", paths: ["M1 2"] },
    ],
  };
  assert.doesNotMatch(emitTypeScript(model), /export const icons\b/);
  const glyphs = emitTypeScriptIcons(model);
  assert.match(glyphs, /export type IconGlyph = readonly string\[\];/);
  assert.match(glyphs, /export type IconName = "arrow-right" \| "share-2";/);
  assert.match(glyphs, /export const arrowRight: IconGlyph = \["M5 12h14"\];/);
  assert.match(glyphs, /export const share2: IconGlyph = \["M1 2"\];/);
  const registry = emitTypeScriptIconsAll(model);
  assert.match(registry, /"arrow-right": arrowRight,/);
  assert.match(registry, /"share-2": share2,/);
});

test("compact density and reduced motion tokens emit across CSS and native targets and enforce invariants", async () => {
  const model = await loadModel(tokensDir);
  const css = emitCss(model);
  assert.match(css, /\[data-density="compact"\]/);
  assert.match(css, /\[data-density="comfortable"\]/);
  assert.match(css, /--acme-size-control-sm: 24px;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\[data-motion="reduced"\]/);
  assert.match(css, /--acme-motion-duration-fast: 0ms;/);
  assert.match(css, /--acme-motion-press-scale: 1;/);
  assert.doesNotMatch(
    css.slice(css.indexOf('[data-motion="reduced"]'), css.indexOf('[data-motion="standard"]')),
    /--acme-motion-duration-toast:/,
  );
  assert.match(emitTypeScript(model), /export const motionReduced\b/);
  assert.match(emitKotlin(model, "acme.tokens"), /pointerCompact/);
  assert.match(emitRust(model), /pub pointer_compact: Sizes/);
  assert.match(emitDart(model), /pointerCompact/);
  assert.match(emitSwift(model), /public var pointerCompact: SizeTokens\?/);

  const dir = await mkdtemp(join(tmpdir(), "xds-compact-bad-"));
  try {
    await cp(tokensDir, dir, { recursive: true });
    await writeFile(
      join(dir, "size.pointer.compact.json"),
      JSON.stringify({
        size: { $type: "dimension", control: { sm: { $value: { value: 20, unit: "px" } } } },
      }),
    );
    await assert.rejects(loadModel(dir), /target-min/);

    await writeFile(
      join(dir, "size.pointer.compact.json"),
      JSON.stringify({
        size: { $type: "dimension", control: { md: { $value: { value: 99, unit: "px" } } } },
      }),
    );
    await assert.rejects(loadModel(dir), /exceeds comfortable/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
