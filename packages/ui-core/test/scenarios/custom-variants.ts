import { heart, star } from "@acme/tokens/icons";
import { defineBadgeTone } from "../../src/badge.ts";
import { defineBannerTone } from "../../src/banner.ts";
import { defineButtonVariant } from "../../src/button.ts";
import { defineCardVariant } from "../../src/card.ts";
import { defineChipVariant } from "../../src/chip.ts";
import { builder, type Screen } from "../../src/preview/model.ts";
import { defineTextVariant } from "../../src/text.ts";
import { defineTooltipVariant } from "../../src/tooltip.ts";

export const TEST_FEATURED_CARD = defineCardVariant({
  name: "featured",
  base: "standard",
  description: "Elevated tinted surface card.",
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

export const TEST_ACCENT_CHIP = defineChipVariant({
  name: "filter-accent",
  base: "standard",
  description: "Accent-tinted filter chip.",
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

export const TEST_SURFACE_TOOLTIP = defineTooltipVariant({
  name: "surface",
  base: "standard",
  description: "Bordered surface tooltip.",
  appearance: {
    background: { custom: "surface-tip-bg", light: "#f8fafc", dark: "#1e293b" },
    foreground: { custom: "surface-tip-text", light: "#0f172a", dark: "#f8fafc" },
    borderColor: { custom: "surface-tip-border", light: "#475569", dark: "#94a3b8" },
    borderWidth: "thin",
    shadow: "subtle",
    radius: "md",
  },
});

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
    cardSelected: boolean;
    chipSelected: boolean;
  }>();
  return screen(
    { clicks: 0, toggled: false, promoSelected: false, cardSelected: false, chipSelected: false },
    [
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
      ui.Card(
        {
          variant: TEST_FEATURED_CARD,
          title: "Featured card",
          selected: ({ cardSelected }) => cardSelected,
          onPress: ({ cardSelected }) => ({ cardSelected: !cardSelected }),
        },
        "Featured card body",
      ),
      ui.Chip({
        variant: TEST_ACCENT_CHIP,
        label: "Accent filter",
        selected: ({ chipSelected }) => chipSelected,
        onPress: ({ chipSelected }) => ({ chipSelected: !chipSelected }),
      }),
      ui.Chip({
        variant: TEST_ACCENT_CHIP,
        label: "Accent filter disabled",
        disabled: true,
      }),
      ui.Tooltip(
        { variant: TEST_SURFACE_TOOLTIP, label: "Surface tip" },
        ui.Button({ variant: "secondary" }, "Custom tip trigger"),
      ),
      ui.Defaults(
        {
          value: {
            Card: { variant: TEST_FEATURED_CARD },
            Chip: { variant: TEST_ACCENT_CHIP },
            Tooltip: { variant: TEST_SURFACE_TOOLTIP },
          },
        },
        ui.Card({ title: "Default featured card" }, "Default card body"),
        ui.Chip({ label: "Default accent chip" }),
        ui.Tooltip({ label: "Default surface tip" }, ui.Button({}, "Default tip trigger")),
      ),
    ],
  );
}
