import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultTheme } from "@acme/tokens";
import {
  defineButtonVariant,
  defineTextVariant,
  resolveButtonAppearance,
  resolveTextAppearance,
} from "./button-variants.ts";
import { mergeDefaults } from "./defaults.ts";

const PROMOTION = defineButtonVariant({
  name: "promotion",
  base: "primary",
  appearance: {
    background: {
      custom: "promo-background",
      light: "#b45309",
      dark: "#fbbf24",
      lightMore: "#92400e",
      darkMore: "#fde047",
    },
    foreground: {
      custom: "promo-text",
      light: "#ffffff",
      dark: "#18181c",
    },
    borderColor: "none",
    borderWidth: "none",
    shadow: "raised",
    radius: "sm",
    states: {
      hover: {
        background: { custom: "promo-background-hover", light: "#92400e", dark: "#f59e0b" },
        foreground: { custom: "promo-text", light: "#ffffff", dark: "#18181c" },
        borderColor: "none",
        shadow: "raised",
      },
      pressed: {
        background: { custom: "promo-background-pressed", light: "#78350f", dark: "#d97706" },
        foreground: { custom: "promo-text", light: "#ffffff", dark: "#18181c" },
        borderColor: "none",
        shadow: "raised",
      },
      selected: null,
      disabled: {
        background: { token: "buttonDisabledBackground" },
        foreground: { token: "buttonDisabledText" },
        borderColor: "none",
      },
    },
    reserveBorderWhenSelectable: false,
  },
});

test("resolves custom Button variant colors across light, dark, and more-contrast", () => {
  const lightStd = resolveButtonAppearance(
    PROMOTION,
    "secondary",
    defaultTheme.colors.light,
    defaultTheme,
    "light",
    "standard",
    defaultTheme.size.touch.buttonRadius,
    48,
  );
  assert.equal(lightStd.background, "#b45309");
  assert.equal(lightStd.foreground, "#ffffff");
  assert.equal(lightStd.shadow, "raised");
  assert.equal(lightStd.radius, defaultTheme.radius.sm);
  assert.equal(lightStd.selected, null);

  const lightMore = resolveButtonAppearance(
    PROMOTION,
    "secondary",
    { ...defaultTheme.colors.light, ...defaultTheme.colors.more.light },
    defaultTheme,
    "light",
    "more",
    defaultTheme.size.touch.buttonRadius,
    48,
  );
  assert.equal(lightMore.background, "#92400e");

  const darkMore = resolveButtonAppearance(
    PROMOTION,
    "secondary",
    { ...defaultTheme.colors.dark, ...defaultTheme.colors.more.dark },
    defaultTheme,
    "dark",
    "more",
    defaultTheme.size.touch.buttonRadius,
    48,
  );
  assert.equal(darkMore.background, "#fde047");
  assert.equal(darkMore.foreground, "#18181c");
});

test("mergeDefaults preserves custom Button variants and overrides cleanly", () => {
  const outer = { Button: { variant: PROMOTION, size: "lg" as const } };
  assert.equal(mergeDefaults(outer, { Button: { size: "sm" } }).Button?.variant, PROMOTION);
  assert.equal(mergeDefaults(outer, { Button: { variant: "primary" } }).Button?.variant, "primary");
});

test("resolveTextAppearance resolves font tokens and colors across modes", () => {
  const eyebrow = defineTextVariant({
    name: "eyebrow",
    base: "footnote",
    appearance: {
      fontFamily: "mono",
      fontSize: "xs",
      fontWeight: "semibold",
      lineHeight: "snug",
      letterSpacing: 0.8,
      color: { token: "textAccent" },
    },
  });
  const resolved = resolveTextAppearance(
    eyebrow,
    defaultTheme,
    defaultTheme.colors.light,
    "light",
    "standard",
  );
  assert.equal(resolved.style.fontSize, defaultTheme.font.size.xs);
  assert.equal(resolved.style.fontWeight, "600");
  assert.equal(resolved.style.letterSpacing, 0.8);
  assert.equal(resolved.color, defaultTheme.colors.light.textAccent);
});
