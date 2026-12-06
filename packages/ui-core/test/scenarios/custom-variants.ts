import { heart, star } from "@acme/tokens/icons";
import { defineBadgeTone } from "../../src/badge.ts";
import { defineBannerTone } from "../../src/banner.ts";
import { defineButtonVariant } from "../../src/button.ts";
import { builder, type Screen } from "../../src/preview/model.ts";
import { defineTextVariant } from "../../src/text.ts";

export const TEST_EYEBROW_TEXT = defineTextVariant({
  name: "eyebrow",
  base: "footnote",
  description: "Compact section kicker.",
  appearance: {
    fontFamily: "sans",
    fontSize: "xs",
    fontWeight: "semibold",
    lineHeight: "snug",
    letterSpacing: 0.8,
    color: { custom: "editorial-kicker", light: "#3730a3", dark: "#c7d2fe" },
  },
});

export const TEST_BETA_BADGE = defineBadgeTone({
  name: "beta",
  base: "accent",
  description: "Preview feature badge.",
  appearance: {
    background: { custom: "beta-background", light: "#eef2ff", dark: "#312e81" },
    foreground: { custom: "beta-text", light: "#3730a3", dark: "#e0e7ff" },
    borderColor: { custom: "beta-border", light: "#4f46e5", dark: "#818cf8" },
    borderWidth: "thin",
  },
});

export const TEST_ANNOUNCEMENT_BANNER = defineBannerTone({
  name: "announcement",
  base: "warning",
  description: "Release announcement banner.",
  appearance: {
    background: { custom: "announce-background", light: "#eff6ff", dark: "#172554" },
    foreground: { custom: "announce-text", light: "#1e3a8a", dark: "#dbeafe" },
    accent: { custom: "announce-accent", light: "#1d4ed8", dark: "#93c5fd" },
    borderColor: "none",
    borderWidth: "none",
  },
});

export const TEST_PROMOTION = defineButtonVariant({
  name: "promotion",
  base: "primary",
  description: "High-emphasis promotional CTA.",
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
    radius: "full",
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

export const TEST_GHOST_DANGER = defineButtonVariant({
  name: "ghost-danger",
  base: "ghost",
  description: "Low-emphasis destructive action.",
  appearance: {
    background: "transparent",
    foreground: { token: "statusDanger" },
    borderColor: "none",
    borderWidth: "none",
    shadow: "none",
    radius: "inherit",
    states: {
      hover: {
        background: { token: "statusDangerSubtle" },
        foreground: { token: "statusDanger" },
        borderColor: "none",
        shadow: "none",
      },
      pressed: {
        background: { token: "statusDangerSubtle" },
        foreground: { token: "statusDanger" },
        borderColor: "none",
        shadow: "none",
      },
      selected: {
        background: { token: "buttonSelectedBackground" },
        backgroundHover: { token: "buttonSelectedBackgroundHover" },
        backgroundPressed: { token: "buttonSelectedBackgroundPressed" },
        foreground: { token: "buttonSelectedText" },
        borderColor: { token: "buttonSelectedBorder" },
        shadow: "none",
        fillIcon: true,
      },
      disabled: {
        background: "transparent",
        foreground: { token: "buttonDisabledText" },
        borderColor: "none",
      },
    },
    reserveBorderWhenSelectable: true,
  },
});

export function customVariants(): Screen {
  const { el, ui, screen } = builder<{
    clicks: number;
    toggled: boolean;
    promoSelected: boolean;
  }>();
  return screen({ clicks: 0, toggled: false, promoSelected: false }, [
    el("div", { id: "custom-variant-clicks" }, ({ clicks }) => String(clicks)),
    ui.Button(
      {
        variant: TEST_PROMOTION,
        onPress: ({ clicks }) => ({ clicks: clicks + 1 }),
      },
      "Upgrade",
    ),
    ui.Button(
      {
        variant: TEST_PROMOTION,
        disabled: true,
        onPress: ({ clicks }) => ({ clicks: clicks + 1 }),
      },
      "Promo disabled",
    ),
    ui.Button(
      {
        variant: TEST_PROMOTION,
        loading: true,
        onPress: ({ clicks }) => ({ clicks: clicks + 1 }),
      },
      "Promo loading",
    ),
    ui.Button(
      {
        variant: TEST_PROMOTION,
        iconStart: star,
        selected: ({ promoSelected }) => promoSelected,
        onPress: ({ promoSelected }) => ({ promoSelected: !promoSelected }),
      },
      "Promo toggle",
    ),
    ui.Button(
      {
        variant: TEST_GHOST_DANGER,
        iconStart: heart,
        selected: ({ toggled }) => toggled,
        onPress: ({ toggled }) => ({ toggled: !toggled }),
      },
      "Delete toggle",
    ),
    ui.Button(
      {
        variant: TEST_GHOST_DANGER,
        disabled: true,
      },
      "Ghost danger disabled",
    ),
    ui.IconButton({
      icon: star,
      label: "Promote icon",
      variant: TEST_PROMOTION,
      onPress: ({ clicks }) => ({ clicks: clicks + 1 }),
    }),
    ui.Defaults(
      {
        value: {
          Button: { variant: TEST_PROMOTION },
          IconButton: { variant: TEST_GHOST_DANGER },
        },
      },
      ui.Button({}, "Default promo"),
      ui.Button({ variant: "primary" }, "Explicit primary"),
      ui.IconButton({ icon: star, label: "Default icon" }),
      // Internal Banner controls must preserve their explicit built-in variants.
      ui.Banner(
        {
          action: { label: "Banner retry", onPress: () => undefined },
          onDismiss: () => undefined,
        },
        "Banner body",
      ),
    ),
    ui.Badge({ tone: TEST_BETA_BADGE }, "Beta badge"),
    ui.Banner({ tone: TEST_ANNOUNCEMENT_BANNER }, "Announcement body"),
    ui.Text({ variant: TEST_EYEBROW_TEXT }, "Eyebrow text"),
    ui.Text({ variant: TEST_EYEBROW_TEXT, tone: "danger" }, "Eyebrow danger text"),
    ui.Defaults(
      {
        value: {
          Badge: { tone: TEST_BETA_BADGE },
          Banner: { tone: TEST_ANNOUNCEMENT_BANNER },
          Text: { variant: TEST_EYEBROW_TEXT },
        },
      },
      ui.Badge({}, "Default beta badge"),
      ui.Banner({}, "Default announcement body"),
      ui.Text({}, "Default eyebrow text"),
    ),
  ]);
}
