import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ACCENT_STEPS,
  NEUTRAL_STEPS,
  buildThemeJson,
  buildVariantsJson,
  contrastRatio,
  evaluateCustomVariant,
  evaluateThemeContrast,
  floor2,
  generateThemeRamps,
  resolveSemanticTheme,
} from "../src/components/theme-engine.ts";

test("contrastRatio and floor2 match WCAG 2.2 reference values", () => {
  assert.equal(floor2(contrastRatio("#000000", "#ffffff")), 21);
  assert.equal(floor2(contrastRatio("#ffffff", "#ffffff")), 1);
  assert.ok(floor2(contrastRatio("#767676", "#ffffff")) >= 4.5);
  assert.ok(floor2(contrastRatio("#4f46e5", "#ffffff")) >= 4.5);
});

test("generateThemeRamps preserves WCAG AA contrast across arbitrary hues", () => {
  for (const accentHue of [0, 25, 145, 245, 310]) {
    const ramps = generateThemeRamps({
      name: `hue-${accentHue}`,
      accentHue,
      accentChroma: 0.95,
      neutralHue: accentHue,
      neutralChroma: 1.0,
      radiusPreset: "default",
    });
    assert.deepEqual(Object.keys(ramps.accent), ACCENT_STEPS);
    assert.deepEqual(Object.keys(ramps.neutral), NEUTRAL_STEPS);

    const semantic = resolveSemanticTheme(ramps);
    const checks = evaluateThemeContrast(semantic);
    assert.equal(checks.length, 7);
    for (const check of checks) {
      assert.equal(
        check.lightPass,
        true,
        `hue ${accentHue} light ${check.id} failed: ${check.lightRatio} < ${check.minRatio}`,
      );
      assert.equal(
        check.darkPass,
        true,
        `hue ${accentHue} dark ${check.id} failed: ${check.darkRatio} < ${check.minRatio}`,
      );
    }
  }
});

test("evaluateCustomVariant passes accessible colors and flags low contrast", () => {
  const good = evaluateCustomVariant({
    component: "Button",
    name: "promotion",
    lightBg: "#b45309",
    lightFg: "#ffffff",
    darkBg: "#fbbf24",
    darkFg: "#18181c",
  });
  assert.equal(good.lightPass, true);
  assert.equal(good.darkPass, true);

  const bad = evaluateCustomVariant({
    component: "Button",
    name: "low-contrast",
    lightBg: "#facc15",
    lightFg: "#ffffff",
    darkBg: "#1e1b4b",
    darkFg: "#312e81",
  });
  assert.equal(bad.lightPass, false);
  assert.equal(bad.darkPass, false);
});

test("buildThemeJson and buildVariantsJson emit valid JSON matching CLI schemas", () => {
  const config = {
    name: "coral",
    accentHue: 25,
    accentChroma: 0.9,
    neutralHue: 30,
    neutralChroma: 0.8,
    radiusPreset: "round" as const,
  };
  const ramps = generateThemeRamps(config);
  const themeDoc = JSON.parse(buildThemeJson(config, ramps)) as Record<string, unknown>;
  assert.equal(themeDoc.schemaVersion, 1);
  assert.equal(themeDoc.name, "coral");
  assert.ok(themeDoc.ramps);
  assert.ok(themeDoc.foundation);

  const variantsDoc = JSON.parse(
    buildVariantsJson({
      component: "Badge",
      name: "Beta Preview",
      lightBg: "#eef2ff",
      lightFg: "#3730a3",
      darkBg: "#312e81",
      darkFg: "#e0e7ff",
    }),
  ) as {
    schemaVersion: number;
    components: { Badge: { tones: Record<string, unknown> } };
  };
  assert.equal(variantsDoc.schemaVersion, 1);
  assert.ok(variantsDoc.components.Badge.tones["beta-preview"]);
});
