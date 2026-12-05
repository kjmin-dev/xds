import { defineButtonVariant } from "../../src/button.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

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
        iconStart: "star",
        selected: ({ promoSelected }) => promoSelected,
        onPress: ({ promoSelected }) => ({ promoSelected: !promoSelected }),
      },
      "Promo toggle",
    ),
    ui.Button(
      {
        variant: TEST_GHOST_DANGER,
        iconStart: "heart",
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
      icon: "star",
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
      ui.IconButton({ icon: "star", label: "Default icon" }),
      // Internal Banner controls must preserve their explicit built-in variants.
      ui.Banner(
        {
          action: { label: "Banner retry", onPress: () => undefined },
          onDismiss: () => undefined,
        },
        "Banner body",
      ),
    ),
  ]);
}
