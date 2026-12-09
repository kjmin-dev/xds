import { A2uiSurface } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import {
  defineBadgeTone,
  defineBannerTone,
  defineButtonVariant,
  defineCardVariant,
  defineChipVariant,
  defineTextVariant,
  defineTooltipVariant,
} from "@acme/ui";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, test } from "vitest";
import "@acme/ui/styles.css";
import "../src/styles.css";
import { page } from "vitest/browser";
import {
  CATALOG_DOCUMENTS,
  extendXdsCatalog,
  extendXdsPointerCatalog,
  XDS_CATALOG_ID,
} from "../src/index.ts";

const PROMOTION = defineButtonVariant({
  name: "promotion",
  base: "primary",
  description: "High-emphasis promotional CTA.",
  appearance: {
    background: {
      custom: "promo-background",
      light: "#b45309",
      dark: "#fbbf24",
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

const BETA_BADGE = defineBadgeTone({
  name: "beta",
  base: "accent",
  description: "Preview feature badge.",
  appearance: {
    background: { custom: "beta-background", light: "#eef2ff", dark: "#312e81" },
    foreground: { custom: "beta-text", light: "#3730a3", dark: "#e0e7ff" },
    borderColor: "none",
    borderWidth: "none",
  },
});

const ANNOUNCEMENT_BANNER = defineBannerTone({
  name: "announcement",
  base: "info",
  description: "Release announcement banner.",
  appearance: {
    background: { custom: "announce-background", light: "#eff6ff", dark: "#172554" },
    foreground: { custom: "announce-text", light: "#1e3a8a", dark: "#dbeafe" },
    accent: { custom: "announce-accent", light: "#1d4ed8", dark: "#93c5fd" },
    borderColor: "none",
    borderWidth: "none",
  },
});

let root: Root | undefined;
afterEach(() => {
  root?.unmount();
  root = undefined;
  document.body.replaceChildren();
});

describe("extendXdsCatalog", () => {
  test("refuses built-in catalog IDs and keeps built-in catalog immutable", () => {
    expect(() =>
      extendXdsCatalog({
        catalogId: XDS_CATALOG_ID,
        variants: [PROMOTION],
      }),
    ).toThrow(/built-in catalog namespace/);

    const extended = extendXdsCatalog({
      catalogId: "https://shop.example.com/a2ui/v1/catalog.json",
      extensionId: "shop",
      variants: [PROMOTION],
    });
    expect(extended.catalogId).toBe("https://shop.example.com/a2ui/v1/catalog.json");

    // Built-in CORE_CATALOG stays untouched.
    const buttonSchema = CATALOG_DOCUMENTS.core.components.Button as {
      allOf: Array<{ properties?: { variant?: { enum?: string[] } } }>;
    };
    const builtInButton = buttonSchema.allOf[1]?.properties?.variant;
    expect(builtInButton?.enum).toEqual(["primary", "secondary", "ghost", "danger"]);
  });

  test("renders registered custom Button and IconButton variants under the extended catalog", async () => {
    const extended = extendXdsCatalog({
      catalogId: "https://shop.example.com/a2ui/v1/catalog.json",
      extensionId: "shop",
      variants: [PROMOTION],
    });
    const processor = new MessageProcessor([extended.catalog]);
    processor.processMessages([
      {
        version: "1.0",
        createSurface: {
          surfaceId: "promo",
          catalogId: extended.catalogId,
        },
      },
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "promo",
          components: [
            {
              id: "root",
              component: "Button",
              label: "Claim offer",
              variant: "promotion",
            },
          ],
        },
      },
    ]);

    const surface = processor.model.getSurface("promo");
    if (!surface) throw new Error("expected promo surface");
    const container = document.body.appendChild(document.createElement("main"));
    root = createRoot(container);
    flushSync(() => root?.render(<A2uiSurface surface={surface} />));

    const button = page.getByRole("button", { name: "Claim offer" }).element();
    expect(button.className).toContain("acme-button--custom");
    expect(button.getAttribute("data-variant")).toBe("promotion");

    // Unregistered variant names are still rejected by schema validation.
    expect(() =>
      processor.processMessages([
        {
          version: "1.0",
          updateComponents: {
            surfaceId: "promo",
            components: [
              {
                id: "bad",
                component: "Button",
                label: "Unknown",
                variant: "not-registered",
              },
            ],
          },
        },
      ]),
    ).toThrow();
  });

  test("renders registered custom Badge and Banner tones under the extended catalog", () => {
    const extended = extendXdsCatalog({
      catalogId: "https://shop.example.com/a2ui/v1/tones-catalog.json",
      extensionId: "shop",
      badgeTones: [BETA_BADGE],
      bannerTones: [ANNOUNCEMENT_BANNER],
    });
    const processor = new MessageProcessor([extended.catalog]);
    processor.processMessages([
      {
        version: "1.0",
        createSurface: {
          surfaceId: "tones",
          catalogId: extended.catalogId,
        },
      },
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "tones",
          components: [
            {
              id: "root",
              component: "Banner",
              message: "Version 1.4 is live",
              tone: "announcement",
            },
          ],
        },
      },
    ]);
    const surface = processor.model.getSurface("tones");
    if (!surface) throw new Error("expected tones surface");
    const container = document.body.appendChild(document.createElement("main"));
    root = createRoot(container);
    flushSync(() => root?.render(<A2uiSurface surface={surface} />));
    const banner = page.getByText("Version 1.4 is live").element().closest(".acme-banner");
    if (!banner) throw new Error("expected extended banner");
    expect(banner.getAttribute("data-tone")).toBe("announcement");
    expect(banner.getAttribute("data-base-tone")).toBe("info");
  });

  test("renders registered custom Text variants under the extended catalog", () => {
    const eyebrow = defineTextVariant({
      name: "eyebrow",
      base: "footnote",
      description: "Compact section kicker.",
      appearance: {
        fontFamily: "sans",
        fontSize: "xs",
        fontWeight: "semibold",
        lineHeight: "snug",
        letterSpacing: 0.8,
        color: { token: "textAccent" },
      },
    });
    const extended = extendXdsCatalog({
      catalogId: "https://shop.example.com/a2ui/v1/text-catalog.json",
      extensionId: "shop",
      textVariants: [eyebrow],
    });
    const processor = new MessageProcessor([extended.catalog]);
    processor.processMessages([
      {
        version: "1.0",
        createSurface: {
          surfaceId: "text-surface",
          catalogId: extended.catalogId,
        },
      },
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "text-surface",
          components: [
            {
              id: "root",
              component: "Text",
              text: "Featured release",
              variant: "eyebrow",
            },
          ],
        },
      },
    ]);
    const surface = processor.model.getSurface("text-surface");
    if (!surface) throw new Error("expected text surface");
    const container = document.body.appendChild(document.createElement("main"));
    root = createRoot(container);
    flushSync(() => root?.render(<A2uiSurface surface={surface} />));
    const el = page.getByText("Featured release").element();
    expect(el.getAttribute("data-acme-text-variant")).toBe("eyebrow");
  });

  test("extends core Card/Chip variants and pointer Tooltip variants", () => {
    const featuredCard = defineCardVariant({
      name: "featured",
      base: "standard",
      description: "Elevated accent-bordered card.",
      appearance: {
        background: { token: "backgroundRaised" },
        borderColor: { token: "accentDefault" },
        borderWidth: "thin",
        shadow: "raised",
        radius: "lg",
        states: {
          hover: {
            background: { token: "cardBackgroundHover" },
            borderColor: { token: "accentDefault" },
            shadow: "raised",
          },
          pressed: {
            background: { token: "cardBackgroundPressed" },
            borderColor: { token: "accentDefault" },
            shadow: "subtle",
          },
          selected: {
            background: { token: "backgroundRaised" },
            borderColor: { token: "borderFocus" },
            shadow: "raised",
          },
        },
      },
    });
    const filterChip = defineChipVariant({
      name: "filter-accent",
      base: "standard",
      description: "Accent filter chip.",
      appearance: {
        background: { token: "chipBackground" },
        foreground: { token: "chipText" },
        borderColor: "transparent",
        borderWidth: "thin",
        radius: "full",
        states: {
          hover: {
            background: { token: "chipBackgroundHover" },
            foreground: { token: "chipText" },
            borderColor: "transparent",
          },
          pressed: {
            background: { token: "chipBackgroundPressed" },
            foreground: { token: "chipText" },
            borderColor: "transparent",
          },
          selected: {
            background: { token: "accentDefault" },
            backgroundHover: { token: "accentHover" },
            backgroundPressed: { token: "accentPressed" },
            foreground: { token: "textOnAccent" },
            borderColor: { token: "accentDefault" },
          },
          disabled: {
            background: { token: "chipDisabledBackground" },
            foreground: { token: "chipDisabledText" },
            borderColor: "transparent",
          },
        },
      },
    });
    const surfaceTooltip = defineTooltipVariant({
      name: "surface",
      base: "standard",
      description: "Surface-colored tooltip.",
      appearance: {
        background: { token: "backgroundSurface" },
        foreground: { token: "textPrimary" },
        borderColor: { token: "borderDefault" },
        borderWidth: "thin",
        shadow: "raised",
        radius: "md",
      },
    });

    const extended = extendXdsCatalog({
      catalogId: "https://shop.example.com/a2ui/v1/surface-catalog.json",
      extensionId: "shop",
      cardVariants: [featuredCard],
      chipVariants: [filterChip],
    });
    const pointerExtended = extendXdsPointerCatalog({
      catalogId: "https://shop.example.com/a2ui/v1/pointer-catalog.json",
      extensionId: "shop",
      tooltipVariants: [surfaceTooltip],
    });

    const cardSchema = (
      extended.document.components.Card as {
        properties: { variant: { enum: string[]; description?: string } };
      }
    ).properties.variant;
    expect(cardSchema.enum).toContain("featured");
    expect(cardSchema.description).toContain("Elevated accent-bordered card.");

    const chipSchema = (
      extended.document.components.Chip as {
        properties: { variant: { enum: string[]; description?: string } };
      }
    ).properties.variant;
    expect(chipSchema.enum).toContain("filter-accent");

    const tooltipSchema = (
      pointerExtended.document.components.Tooltip as {
        properties: { variant: { enum: string[]; description?: string } };
      }
    ).properties.variant;
    expect(tooltipSchema.enum).toContain("surface");

    const processor = new MessageProcessor([extended.catalog]);
    processor.processMessages([
      {
        version: "1.0",
        createSurface: {
          surfaceId: "surface-variants",
          catalogId: extended.catalogId,
        },
      },
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "surface-variants",
          components: [
            {
              id: "root",
              component: "Card",
              title: "Featured Plan",
              variant: "featured",
              children: ["chip"],
            },
            {
              id: "chip",
              component: "Chip",
              label: "Annual",
              variant: "filter-accent",
              selected: true,
            },
          ],
        },
      },
    ]);
    const surface = processor.model.getSurface("surface-variants");
    if (!surface) throw new Error("expected surface-variants");
    const container = document.body.appendChild(document.createElement("main"));
    root = createRoot(container);
    flushSync(() => root?.render(<A2uiSurface surface={surface} />));
    const cardEl = container.querySelector('[data-variant="featured"]');
    expect(cardEl?.getAttribute("data-base-variant")).toBe("standard");
    const chipEl = container.querySelector('[data-variant="filter-accent"]');
    expect(chipEl?.getAttribute("data-base-variant")).toBe("standard");
  });
});
