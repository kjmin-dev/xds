import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultTheme } from "@acme/tokens";
import {
  defineButtonVariant,
  defineCardVariant,
  defineChipVariant,
  defineTextVariant,
  resolveButtonAppearance,
  resolveCardAppearance,
  resolveChipAppearance,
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

test("resolveCardAppearance and resolveChipAppearance resolve custom surface tokens across modes", () => {
  const featured = defineCardVariant({
    name: "featured",
    base: "standard",
    appearance: {
      background: { custom: "surface-card-bg", light: "#f8fafc", dark: "#1e1b2e" },
      borderColor: { token: "borderDefault" },
      borderWidth: "thin",
      shadow: "raised",
      radius: "xl",
      states: {
        hover: {
          background: { custom: "surface-card-hover", light: "#f1f5f9", dark: "#27233a" },
          borderColor: { token: "borderDefault" },
          shadow: "raised",
        },
        pressed: {
          background: { custom: "surface-card-pressed", light: "#e2e8f0", dark: "#312c47" },
          borderColor: { token: "borderDefault" },
          shadow: "raised",
        },
        selected: {
          background: { custom: "surface-card-bg", light: "#f8fafc", dark: "#1e1b2e" },
          borderColor: { token: "cardBorderSelected" },
          shadow: "raised",
        },
      },
    },
  });
  const cardDark = resolveCardAppearance(
    featured,
    defaultTheme.colors.dark,
    defaultTheme,
    "dark",
    "standard",
  );
  assert.equal(cardDark.background, "#1e1b2e");
  assert.equal(cardDark.pressedBackground, "#312c47");
  assert.equal(cardDark.radius, defaultTheme.radius.xl);
  assert.equal(cardDark.shadow, "raised");

  const accentChip = defineChipVariant({
    name: "filter-accent",
    base: "standard",
    appearance: {
      background: { custom: "surface-chip-bg", light: "#eef2ff", dark: "#1e1b4b" },
      foreground: { custom: "surface-chip-text", light: "#312e81", dark: "#e0e7ff" },
      borderColor: "none",
      borderWidth: "none",
      radius: "md",
      states: {
        hover: {
          background: { custom: "surface-chip-hover", light: "#e0e7ff", dark: "#312e81" },
          foreground: { custom: "surface-chip-text", light: "#312e81", dark: "#e0e7ff" },
          borderColor: "none",
        },
        pressed: {
          background: { custom: "surface-chip-pressed", light: "#c7d2fe", dark: "#3730a3" },
          foreground: { custom: "surface-chip-text", light: "#312e81", dark: "#e0e7ff" },
          borderColor: "none",
        },
        selected: {
          background: { token: "chipSelectedBackground" },
          backgroundHover: { token: "chipSelectedBackgroundHover" },
          backgroundPressed: { token: "chipSelectedBackgroundPressed" },
          foreground: { token: "chipSelectedText" },
          borderColor: { token: "chipSelectedBorder" },
        },
        disabled: {
          background: { token: "chipDisabledBackground" },
          foreground: { token: "chipDisabledText" },
          borderColor: "none",
        },
      },
    },
  });
  const chipLight = resolveChipAppearance(
    accentChip,
    defaultTheme.colors.light,
    defaultTheme,
    "light",
    "standard",
  );
  assert.equal(chipLight.background, "#eef2ff");
  assert.equal(chipLight.foreground, "#312e81");
  assert.equal(chipLight.radius, defaultTheme.radius.md);
});
