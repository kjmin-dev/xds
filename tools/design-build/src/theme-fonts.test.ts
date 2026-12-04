import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { emitTypeScriptTheme } from "./emit.ts";
import {
  checkTheme,
  reactNativeFonts,
  readContract,
  themeModel,
  themeOverrides,
} from "./theme-contract.ts";

const root = join(import.meta.dirname, "../../..");
const contract = await readContract(root);
const partial = { version: contract.version, preset: "ocean" };

test("a malformed React Native font section fails before a theme can be exported", async () => {
  const cases: [unknown, RegExp][] = [
    [null, /react-native must be an object/],
    [[], /react-native must be an object/],
    [{ font: "Inter" }, /react-native: unknown key "font"/],
    [{ fonts: "   " }, /react-native\.fonts must be the name/],
    [{ fonts: null }, /react-native\.fonts must be an object/],
    [{ fonts: [] }, /react-native\.fonts must be an object/],
    [{ fonts: { bold: "Inter-Bold" } }, /must name the regular face/],
    [{ fonts: { regular: "" } }, /fonts\.regular must be/],
    [{ fonts: { regular: "Inter", heavy: "Inter-Black" } }, /"heavy"/],
    [{ fonts: { regular: "Inter", bold: 700 } }, /fonts\.bold must be/],
  ];
  for (const [section, message] of cases) {
    const file = { ...partial, "react-native": section };
    assert.throws(() => reactNativeFonts(file), message);
    await assert.rejects(checkTheme(root, file, contract), message);
  }
});

test("font exports preserve a single loaded name or a complete weight mapping", async () => {
  const model = await themeModel(root, partial, contract);
  const options = { name: "brand", source: "brand.json", importFrom: "@xds/react-native" };
  for (const fonts of [
    'Brand "Sans"',
    { regular: "Regular", medium: "Medium", semibold: "Semibold", bold: "Bold" },
  ]) {
    const checked = reactNativeFonts({ ...partial, "react-native": { fonts } });
    const module = emitTypeScriptTheme(model, { ...options, fonts: checked });
    assert.ok(
      module.endsWith(`export const brandFonts = ${JSON.stringify(fonts, null, 2)} as const;\n`),
    );
  }
  const fonts = reactNativeFonts({ ...partial, "react-native": {} });
  assert.equal(fonts, undefined);
  assert.doesNotMatch(emitTypeScriptTheme(model, { ...options, fonts }), /brandFonts/);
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
