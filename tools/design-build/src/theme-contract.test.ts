import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { isRecord, loadModel } from "./model.ts";
import {
  checkTheme,
  reactNativeFonts,
  readContract,
  themeContract,
  themeModel,
  themeOverrides,
  writeThemeTokens,
} from "./theme-contract.ts";
import { applyTheme } from "./themes.ts";

const root = join(import.meta.dirname, "../../..");
const tokens = join(root, "design/tokens");
const contract = await readContract(root);
const { version } = contract;
const partial = { version, preset: "ocean" };

test("the generated contract describes every public token, including both kinds of glass tokens", async () => {
  assert.deepEqual(themeContract(await loadModel(tokens), version), contract);
  assert.equal(
    await readFile(join(root, "design/theme-contract.json"), "utf8"),
    `${JSON.stringify(contract, null, 2)}\n`,
  );
  assert.equal(contract.colors["color.glass.tint"], "color");
  assert.equal(contract.values["glass.saturation"], "number");
  assert.equal(contract.sizes["size.control.md"], "dimension");
});

test("a full theme supplies every section and resolves the original DTCG aliases", async () => {
  async function raw(file: string) {
    const entries: Record<string, unknown> = {};
    function visit(value: unknown, path: string[]) {
      if (!isRecord(value)) return;
      if (Object.hasOwn(value, "$value")) {
        entries[path.join(".")] = value.$value;
        return;
      }
      for (const [key, child] of Object.entries(value)) {
        if (!key.startsWith("$")) visit(child, [...path, key]);
      }
    }
    visit(JSON.parse(await readFile(join(tokens, file), "utf8")), []);
    return entries;
  }
  const base = await raw("base.json");
  const values = Object.fromEntries(
    Object.entries(base).filter(([path]) => !path.startsWith("color.")),
  );
  const baseColors = Object.fromEntries(
    Object.entries(base).filter(([path]) => path.startsWith("color.")),
  );
  const full = {
    version,
    values,
    light: { ...baseColors, ...(await raw("color.light.json")) },
    dark: { ...baseColors, ...(await raw("color.dark.json")) },
    pointer: await raw("size.pointer.json"),
    touch: await raw("size.touch.json"),
  };
  assert.equal((await checkTheme(root, full, contract)).ok, true);
  delete full.touch["size.control.md"];
  await assert.rejects(checkTheme(root, full, contract), /missing touch.size.control.md/);
});

test("a partial theme validates foundation and size values and follows aliases before checking contrast", async () => {
  const result = await checkTheme(
    root,
    {
      ...partial,
      values: { "glass.blur": { value: 12, unit: "px" } },
      pointer: { "size.control.md": { value: 36, unit: "px" } },
      touch: { "size.control.md": { value: 48, unit: "px" } },
      dark: { "color.text.primary": "{color.background.base}" },
    },
    contract,
  );
  assert.equal(result.ok, false);
  // In dark mode alone, at both contrasts.
  assert.ok(result.failures.every((failure) => /\(dark(?:, more contrast)?\)/.test(failure)));
  assert.ok(result.failures.some((failure) => failure.includes("(dark, more contrast)")));
  assert.ok(
    result.failures.some((failure) => failure.startsWith("field.text on field.background")),
  );
});

test("custom glass uses the same stacked backgrounds and thresholds as the token build", async () => {
  const result = await checkTheme(
    root,
    {
      ...partial,
      dark: { "color.glass.highlight": { colorSpace: "srgb", components: [1, 1, 1], alpha: 0.7 } },
    },
    contract,
  );
  assert.ok(
    result.failures.some((line) =>
      line.includes(
        "sheet.handle on glass.highlight over glass.tint-strong over scrim over rgb(255 255 255) (dark)",
      ),
    ),
  );
});

test("malformed themes identify the bad section, token, type, alias or version", async () => {
  const cases: [object, RegExp][] = [
    [{ version: "other" }, /contract version/],
    [{ preset: "../indigo" }, /unknown preset/],
    [{ lights: {} }, /unknown key "lights"/],
    [{ dark: null }, /dark must be an object/],
    [{ light: { "color.typo": 1 } }, /unknown key "color.typo"/],
    [{ values: { "color.text.primary": 1 } }, /unknown key/],
    [{ touch: { "size.control.md": { value: 2, unit: "em" } } }, /size.control.md.*px/],
    [{ values: { "font.weight.medium": "{glass.saturation}" } }, /fontWeight.*number/],
    [{ values: { "glass.blur": { value: Infinity, unit: "px" } } }, /glass.blur/],
    [{ dark: { "color.text.primary": "{color.text.primary}" } }, /refers to itself/],
    [{ "react-native": { font: "Inter" } }, /react-native: unknown key "font"/],
    [{ "react-native": { fonts: "" } }, /react-native\.fonts must be the name/],
    [{ "react-native": { fonts: { bold: "Inter-Bold" } } }, /must name the regular face/],
    [{ "react-native": { fonts: { regular: "Inter", heavy: "Inter-Black" } } }, /"heavy"/],
    [{ "react-native": { fonts: { regular: "Inter", bold: 700 } } }, /fonts\.bold must be/],
  ];
  for (const [fields, message] of cases) {
    await assert.rejects(checkTheme(root, { ...partial, ...fields }, contract), message);
  }
});

test("a theme file names the fonts a React Native app loaded, which only React Native reads", async () => {
  const fonts = { regular: "Inter_400Regular", bold: "Inter_700Bold" };
  const file = { ...partial, "react-native": { fonts } };
  assert.deepEqual(reactNativeFonts(file), fonts);
  assert.equal(reactNativeFonts({ ...partial, "react-native": { fonts: "Georgia" } }), "Georgia");
  assert.equal(reactNativeFonts(partial), undefined);
  // The other clients' checks and builds take the file as they take it without the section.
  assert.equal((await checkTheme(root, file, contract)).ok, true);
  assert.deepEqual(themeOverrides(file, contract), themeOverrides(partial, contract));
});

test("ramp files must provide exactly the preset's steps", async () => {
  const ramp = JSON.parse(await readFile(join(root, "design/themes/ocean.json"), "utf8"));
  assert.equal((await checkTheme(root, ramp, contract)).ok, true);
  delete ramp.palette.accent["500"];
  await assert.rejects(checkTheme(root, ramp, contract), /palette.accent.500/);
});

test("deprecated tokens are recorded in the contract, keep working, and warn on override", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "xds-deprecated-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await cp(tokens, dir, { recursive: true });

  for (const file of ["color.light.json", "color.dark.json"]) {
    const path = join(dir, file);
    const json = JSON.parse(await readFile(path, "utf8")) as {
      color: { text: { tertiary: Record<string, unknown> } };
    };
    json.color.text.tertiary.$deprecated = "use color.text.secondary";
    await writeFile(path, `${JSON.stringify(json, null, 2)}\n`);
  }
  const basePath = join(dir, "base.json");
  const baseJson = JSON.parse(await readFile(basePath, "utf8")) as {
    glass: { blur: Record<string, unknown> };
  };
  baseJson.glass.blur.$deprecated = true;
  await writeFile(basePath, `${JSON.stringify(baseJson, null, 2)}\n`);

  const deprecatedContract = themeContract(await loadModel(dir), version);
  assert.deepEqual(deprecatedContract.deprecated, {
    "color.text.tertiary": "use color.text.secondary",
    "glass.blur": "",
  });

  const result = await checkTheme(
    root,
    {
      ...partial,
      values: { "glass.blur": { value: 12, unit: "px" } },
      light: { "color.text.tertiary": "{color.text.secondary}" },
    },
    deprecatedContract,
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.warnings, [
    "values.glass.blur is deprecated",
    "light.color.text.tertiary is deprecated: use color.text.secondary",
  ]);
});

test("malformed or asymmetric $deprecated values fail token loading", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "xds-deprecated-bad-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await cp(tokens, dir, { recursive: true });

  const lightPath = join(dir, "color.light.json");
  const lightJson = JSON.parse(await readFile(lightPath, "utf8")) as {
    color: { text: { tertiary: Record<string, unknown> } };
  };
  lightJson.color.text.tertiary.$deprecated = "use color.text.secondary";
  await writeFile(lightPath, `${JSON.stringify(lightJson, null, 2)}\n`);
  await assert.rejects(loadModel(dir), /same \$deprecated value in light and dark mode/);

  lightJson.color.text.tertiary.$deprecated = false;
  await writeFile(lightPath, `${JSON.stringify(lightJson, null, 2)}\n`);
  await assert.rejects(loadModel(dir), /\$deprecated must be true or a non-empty string/);
});

test("a theme file written into a project's tokens builds what the checker checked", async () => {
  const project = await mkdtemp(join(tmpdir(), "xds-theme-tokens-"));
  try {
    await cp(join(root, "design"), join(project, "design"), { recursive: true });
    const input = {
      version,
      preset: "ocean",
      light: {
        "color.field.text": "{color.text.primary}",
        // Shared by both modes in base.json: the light mode's file takes the change.
        "color.scrim": { colorSpace: "srgb", components: [0, 0, 0], alpha: 0.4, hex: "#000000" },
      },
      touch: { "size.control.md": { value: 52, unit: "px" } },
      values: { "radius.lg": { value: 14, unit: "px" } },
    };
    const expected = await themeModel(root, input, contract);
    await applyTheme(project, "ocean");
    const changed = await writeThemeTokens(project, input, contract);
    assert.deepEqual(changed.sort(), [
      "design/tokens/base.json",
      "design/tokens/color.light.json",
      "design/tokens/size.touch.json",
    ]);
    assert.deepEqual(await loadModel(join(project, "design/tokens")), expected);
  } finally {
    await rm(project, { recursive: true, force: true });
  }
});
