import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import {
  emitDartVariants,
  emitExtendedA2uiCatalog,
  emitKotlinVariants,
  emitReactNativeVariants,
  emitRustVariants,
  emitSwiftVariants,
  emitVariantsCss,
  emitWebVariants,
} from "./emit-variants.ts";
import { loadModel } from "./model.ts";
import { readContract, themeModel } from "./theme-contract.ts";
import { checkVariants, resolveVariantManifest } from "./variants.ts";

const root = join(import.meta.dirname, "../../..");
const tokens = join(root, "design/tokens");
const contract = await readContract(root);
const model = await loadModel(tokens);
const { version } = contract;

const PROMO_MANIFEST = {
  schemaVersion: 1,
  contractVersion: version,
  extensionId: "acme-shop",
  tokens: {
    light: {
      "color.promo.background": {
        $type: "color",
        $value: { colorSpace: "srgb", components: [0.706, 0.325, 0.035], alpha: 1, hex: "#b45309" },
      },
      "color.promo.background-hover": {
        $type: "color",
        $value: { colorSpace: "srgb", components: [0.573, 0.251, 0.055], alpha: 1, hex: "#92400e" },
      },
      "color.promo.background-pressed": {
        $type: "color",
        $value: { colorSpace: "srgb", components: [0.471, 0.208, 0.059], alpha: 1, hex: "#78350f" },
      },
      "color.promo.text": {
        $type: "color",
        $value: "{color.text.on-accent}",
      },
    },
    dark: {
      "color.promo.background": {
        $type: "color",
        $value: { colorSpace: "srgb", components: [0.984, 0.749, 0.141], alpha: 1, hex: "#fbbf24" },
      },
      "color.promo.background-hover": {
        $type: "color",
        $value: { colorSpace: "srgb", components: [0.961, 0.62, 0.043], alpha: 1, hex: "#f59e0b" },
      },
      "color.promo.background-pressed": {
        $type: "color",
        $value: { colorSpace: "srgb", components: [0.851, 0.467, 0.024], alpha: 1, hex: "#d97706" },
      },
      "color.promo.text": {
        $type: "color",
        $value: { colorSpace: "srgb", components: [0.094, 0.094, 0.11], alpha: 1, hex: "#18181c" },
      },
    },
    lightContrast: {
      "color.promo.background": {
        $type: "color",
        $value: { colorSpace: "srgb", components: [0.573, 0.251, 0.055], alpha: 1, hex: "#92400e" },
      },
    },
    darkContrast: {
      "color.promo.background": {
        $type: "color",
        $value: { colorSpace: "srgb", components: [0.992, 0.878, 0.278], alpha: 1, hex: "#fde047" },
      },
    },
  },
  components: {
    Button: {
      variants: {
        promotion: {
          description: "High-emphasis promotional CTA.",
          extends: "primary",
          appearance: {
            background: "{color.promo.background}",
            foreground: "{color.promo.text}",
            shadow: "{shadow.raised}",
            states: {
              hover: { background: "{color.promo.background-hover}" },
              pressed: { background: "{color.promo.background-pressed}" },
            },
          },
        },
        "promotion-pill": {
          description: "Pill-shaped promotional CTA.",
          extends: "promotion",
          appearance: {
            radius: "{radius.full}",
          },
        },
        "ghost-danger": {
          description: "Low-emphasis destructive action.",
          extends: "ghost",
          appearance: {
            foreground: "{color.status.danger}",
            states: {
              hover: { background: "{color.status.danger-subtle}" },
              pressed: { background: "{color.status.danger-subtle}" },
            },
          },
        },
      },
    },
  },
};

test("validates a multi-variant manifest with custom tokens, chained inheritance, and contrast", () => {
  const { result, manifest } = checkVariants(PROMO_MANIFEST, model, contract);
  assert.equal(result.ok, true, result.failures.join("\n"));
  assert.deepEqual(result.warnings, []);
  assert.equal(manifest.buttonVariants.length, 3);

  const [promo, pill, ghostDanger] = manifest.buttonVariants;
  assert.equal(promo?.base, "primary");
  assert.deepEqual(promo?.chain, ["primary"]);
  assert.equal(promo?.appearance.states.selected, null);

  assert.equal(pill?.base, "primary");
  assert.deepEqual(pill?.chain, ["promotion", "primary"]);
  assert.equal(pill?.appearance.radius, "full");
  assert.equal(pill?.appearance.shadow, "raised");

  assert.equal(ghostDanger?.base, "ghost");
  assert.equal(ghostDanger?.appearance.background.kind, "transparent");
  assert.equal(ghostDanger?.appearance.states.disabled.background.kind, "transparent");
  assert.equal(ghostDanger?.appearance.reserveBorderWhenSelectable, true);
  assert.deepEqual(ghostDanger?.appearance.states.hover.foreground, {
    kind: "token",
    path: "status.danger",
  });
});

test("pure contract aliases in custom tokens compile to live token references", () => {
  const { manifest } = resolveVariantManifest(
    {
      schemaVersion: 1,
      contractVersion: version,
      tokens: {
        light: { "color.brand.ink": { $type: "color", $value: "{color.text.primary}" } },
        dark: { "color.brand.ink": { $type: "color", $value: "{color.text.primary}" } },
      },
      components: {
        Button: {
          variants: {
            quiet: {
              extends: "ghost",
              appearance: { foreground: "{color.brand.ink}" },
            },
          },
        },
      },
    },
    model,
    contract,
  );
  assert.equal(manifest.customTokens[0]?.aliasOf, "text.primary");
  assert.deepEqual(manifest.buttonVariants[0]?.appearance.foreground, {
    kind: "token",
    path: "text.primary",
  });
});

test("overriding rest.background without hover/pressed falls back to rest and warns (errors in strict)", () => {
  const input = {
    schemaVersion: 1,
    contractVersion: version,
    components: {
      Button: {
        variants: {
          inverse: {
            extends: "primary",
            appearance: {
              background: "{color.background.inverse}",
              foreground: "{color.text.on-inverse}",
            },
          },
        },
      },
    },
  };
  const { result, manifest } = checkVariants(input, model, contract);
  assert.equal(result.ok, true, result.failures.join("\n"));
  assert.equal(result.warnings.length, 2);
  assert.match(result.warnings[0] ?? "", /states\.hover\.background/);
  assert.match(result.warnings[1] ?? "", /states\.pressed\.background/);
  assert.deepEqual(manifest.buttonVariants[0]?.appearance.states.hover.background, {
    kind: "token",
    path: "background.inverse",
  });

  const strict = checkVariants(input, model, contract, { strict: true });
  assert.equal(strict.result.ok, false);
  assert.equal(strict.result.failures.length, 2);
});

test("rejects unknown properties, unsupported components, raw values, cycles, collisions, and bad tokens", () => {
  const cases: [object, RegExp][] = [
    [{ schemaVersion: 2, contractVersion: version, components: {} }, /schemaVersion/],
    [{ schemaVersion: 1, contractVersion: "9.0.0", components: {} }, /incompatible/],
    [{ schemaVersion: 1, contractVersion: "1.99.0", components: {} }, /newer xds/],
    [
      { schemaVersion: 1, contractVersion: version, components: { Dialog: {} } },
      /does not support/,
    ],
    [
      {
        schemaVersion: 1,
        contractVersion: version,
        components: { Button: { variants: { primary: { extends: "secondary" } } } },
      },
      /collides/,
    ],
    [
      {
        schemaVersion: 1,
        contractVersion: version,
        components: {
          Button: {
            variants: {
              a: { extends: "b" },
              b: { extends: "a" },
            },
          },
        },
      },
      /inheritance cycle.*a -> b -> a/,
    ],
    [
      {
        schemaVersion: 1,
        contractVersion: version,
        components: {
          Button: {
            variants: {
              promo: { extends: "primary", appearance: { padding: "{space.4}" } },
            },
          },
        },
      },
      /unknown key "padding"/,
    ],
    [
      {
        schemaVersion: 1,
        contractVersion: version,
        components: {
          Button: {
            variants: {
              promo: { extends: "primary", appearance: { background: "#ff0000" } },
            },
          },
        },
      },
      /raw value "#ff0000"/,
    ],
    [
      {
        schemaVersion: 1,
        contractVersion: version,
        components: {
          Button: {
            variants: {
              promo: { extends: "primary", appearance: { background: "{palette.accent.500}" } },
            },
          },
        },
      },
      /private palette token/,
    ],
    [
      {
        schemaVersion: 1,
        contractVersion: version,
        components: {
          Button: {
            variants: {
              promo: { extends: "primary", appearance: { background: "{color.does.not.exist}" } },
            },
          },
        },
      },
      /unknown color token/,
    ],
    [
      {
        schemaVersion: 1,
        contractVersion: version,
        components: {
          Button: {
            variants: {
              promo: { extends: "primary", clients: ["unknown-stack"] },
            },
          },
        },
      },
      /unknown client/,
    ],
    [
      {
        schemaVersion: 1,
        contractVersion: version,
        tokens: {
          light: { "color.text.primary": { $value: "{color.accent.default}" } },
          dark: { "color.text.primary": { $value: "{color.accent.default}" } },
        },
        components: {},
      },
      /collides with built-in contract token/,
    ],
    [
      {
        schemaVersion: 1,
        contractVersion: version,
        tokens: {
          light: {
            "color.only.light": { $value: "{color.accent.default}" },
          },
          dark: {},
        },
        components: {},
      },
      /missing custom token/,
    ],
  ];

  for (const [bad, pattern] of cases) {
    assert.throws(() => checkVariants(bad, model, contract), pattern);
  }
});

test("catches low contrast, transparent surface assumptions, and more-contrast regressions", () => {
  // White text on transparent fails on standard light surfaces, passes when declared for inverse surface.
  const onInverse = {
    schemaVersion: 1,
    contractVersion: version,
    components: {
      Button: {
        variants: {
          "on-inverse": {
            extends: "ghost",
            appearance: {
              foreground: "{color.text.on-inverse}",
              states: {
                hover: { background: "transparent" },
                pressed: { background: "transparent" },
                selected: null,
              },
            },
          },
        },
      },
    },
  };
  assert.equal(checkVariants(onInverse, model, contract).result.ok, false);

  const declared = {
    ...onInverse,
    components: {
      Button: {
        variants: {
          "on-inverse": {
            ...onInverse.components.Button.variants["on-inverse"],
            contrast: { surfaces: ["{color.background.inverse}"] },
          },
        },
      },
    },
  };
  assert.equal(checkVariants(declared, model, contract).result.ok, true);

  // More-contrast lowering contrast below standard fails.
  const regressed = structuredClone(PROMO_MANIFEST);
  regressed.tokens.lightContrast["color.promo.background"] = {
    $type: "color",
    $value: { colorSpace: "srgb", components: [0.851, 0.467, 0.024], alpha: 1, hex: "#d97706" },
  };
  const regResult = checkVariants(regressed, model, contract).result;
  assert.equal(regResult.ok, false);
  assert.ok(regResult.failures.some((line) => line.includes("more contrast")));
});

test("works against other theme presets", async () => {
  const ocean = await themeModel(root, { version, preset: "ocean" }, contract);
  const { result } = checkVariants(PROMO_MANIFEST, ocean, contract);
  assert.equal(result.ok, true, result.failures.join("\n"));
});

test("emits all 8 target formats cleanly and protects built-in A2UI catalog IDs", async () => {
  const { manifest } = resolveVariantManifest(PROMO_MANIFEST, model, contract);

  const webTs = emitWebVariants(manifest, { source: "variants.json", importFrom: "@xds/core" });
  assert.match(webTs, /export const promotionButton: CustomButtonVariant<"promotion">/);
  assert.match(webTs, /export const ghostDangerButton: CustomButtonVariant<"ghost-danger">/);
  assert.match(webTs, /token: "statusDanger"/);

  const css = emitVariantsCss(manifest, {
    source: "variants.json",
    prefix: "xds",
    layer: "xds.variants",
  });
  assert.match(css, /@layer xds\.variants/);
  assert.match(css, /--xds-ext-color-promo-background: light-dark\(#b45309, #fbbf24\)/);
  assert.match(css, /@media \(prefers-contrast: more\)/);
  assert.doesNotMatch(css, /\.xds-button/);

  const rnTs = emitReactNativeVariants(manifest, {
    source: "variants.json",
    importFrom: "@xds/react-native",
  });
  assert.match(rnTs, /from "@xds\/react-native"/);

  const kt = emitKotlinVariants(manifest, {
    name: "shop",
    source: "variants.json",
    packageName: "com.shop.ui",
    tokensPackage: "xds.tokens",
    uiPackage: "xds.ui",
  });
  assert.match(kt, /object ShopVariants/);
  assert.match(kt, /val Promotion = CustomButtonVariant/);
  assert.match(kt, /ColorToken\.StatusDanger/);

  const dart = emitDartVariants(manifest, {
    name: "shop",
    source: "variants.json",
    tokensLibrary: "package:xds_ui/tokens.dart",
    uiLibrary: "package:xds_ui/xds_ui.dart",
  });
  assert.match(dart, /abstract final class ShopVariants/);
  assert.match(dart, /static const promotion = CustomButtonVariant/);
  assert.match(dart, /ColorToken\.statusDanger/);

  const rust = emitRustVariants(manifest, {
    source: "variants.json",
    tokensPath: "xds_ui::tokens",
    uiPath: "xds_ui",
  });
  assert.match(rust, /pub const PROMOTION: CustomButtonVariant/);
  assert.match(rust, /ColorToken::StatusDanger/);

  const swift = emitSwiftVariants(manifest, {
    name: "shop",
    source: "variants.json",
    uiModule: "XdsUI",
  });
  assert.match(swift, /public extension CustomButtonVariant/);
  assert.match(swift, /static let promotion = CustomButtonVariant/);
  assert.match(swift, /\.token\(\.statusDanger\)/);

  const baseCatalog = JSON.parse(
    await readFile(join(root, "a2ui/generated/v1/catalog.json"), "utf8"),
  );
  assert.throws(
    () =>
      emitExtendedA2uiCatalog(
        baseCatalog,
        manifest,
        "https://xds.studiocyf.app/a2ui/v1/catalog.json",
      ),
    /cannot reuse the built-in catalog namespace/,
  );

  const extended = JSON.parse(
    emitExtendedA2uiCatalog(baseCatalog, manifest, "https://shop.example.com/a2ui/v1/catalog.json"),
  );
  assert.equal(extended.catalogId, "https://shop.example.com/a2ui/v1/catalog.json");
  assert.deepEqual(extended["x-xds-extension"].variants.Button, [
    "promotion",
    "promotion-pill",
    "ghost-danger",
  ]);
  const btnEnum = extended.components.Button.allOf[1].properties.variant.enum;
  assert.deepEqual(btnEnum, [
    "primary",
    "secondary",
    "ghost",
    "danger",
    "promotion",
    "promotion-pill",
    "ghost-danger",
  ]);
});

test("validates, contrast-checks, and emits custom Badge and Banner tones across all 8 formats", async () => {
  const color = (hex: string) => {
    const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
    const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
    const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
    return {
      $type: "color",
      $value: { colorSpace: "srgb", components: [r, g, b], alpha: 1, hex },
    };
  };
  const manifestInput = {
    schemaVersion: 1,
    contractVersion: contract.version,
    extensionId: "phase2-demo",
    tokens: {
      light: {
        "color.beta.background": color("#eef2ff"),
        "color.beta.text": color("#3730a3"),
        "color.beta.border": color("#4f46e5"),
        "color.announce.background": color("#eff6ff"),
        "color.announce.text": color("#1e3a8a"),
        "color.announce.accent": color("#1d4ed8"),
      },
      dark: {
        "color.beta.background": color("#312e81"),
        "color.beta.text": color("#e0e7ff"),
        "color.beta.border": color("#818cf8"),
        "color.announce.background": color("#172554"),
        "color.announce.text": color("#dbeafe"),
        "color.announce.accent": color("#93c5fd"),
      },
    },
    components: {
      Badge: {
        tones: {
          beta: {
            description: "Feature preview badge.",
            extends: "accent",
            appearance: {
              background: "{color.beta.background}",
              foreground: "{color.beta.text}",
              borderColor: "{color.beta.border}",
              borderWidth: "{border.width.thin}",
            },
          },
          "beta-quiet": {
            extends: "beta",
            appearance: {
              borderColor: "none",
              borderWidth: "none",
            },
          },
        },
      },
      Banner: {
        tones: {
          announcement: {
            description: "Product release announcement banner.",
            extends: "info",
            appearance: {
              background: "{color.announce.background}",
              foreground: "{color.announce.text}",
              accent: "{color.announce.accent}",
            },
          },
        },
      },
    },
  };

  const { result, manifest } = checkVariants(manifestInput, model, contract);
  assert.equal(result.ok, true, result.failures.join("\n"));
  assert.equal(manifest.badgeTones.length, 2);
  assert.equal(manifest.bannerTones.length, 1);
  assert.equal(manifest.badgeTones[1]?.base, "accent");
  assert.deepEqual(manifest.badgeTones[1]?.chain, ["beta", "accent"]);
  assert.equal(manifest.bannerTones[0]?.base, "info");

  const web = emitWebVariants(manifest, { source: "xds.variants.json", importFrom: "@xds/react" });
  assert.match(web, /export const betaBadge: CustomBadgeTone<"beta">/);
  assert.match(web, /export const announcementBanner: CustomBannerTone<"announcement">/);
  assert.match(web, /export const badgeTones:/);
  assert.match(web, /export const bannerTones:/);

  const rn = emitReactNativeVariants(manifest, {
    source: "xds.variants.json",
    importFrom: "@xds/react-native",
  });
  assert.match(rn, /betaBadge/);
  assert.match(rn, /announcementBanner/);

  const kotlin = emitKotlinVariants(manifest, {
    name: "brand",
    source: "xds.variants.json",
    packageName: "acme.variants",
    tokensPackage: "acme.tokens",
    uiPackage: "acme.ui",
  });
  assert.match(kotlin, /val BetaBadge = CustomBadgeTone/);
  assert.match(kotlin, /val AnnouncementBanner = CustomBannerTone/);

  const dart = emitDartVariants(manifest, {
    name: "brand",
    source: "xds.variants.json",
    uiLibrary: "package:acme_ui/acme_ui.dart",
    tokensLibrary: "package:acme_ui/tokens.dart",
  });
  assert.match(dart, /static const betaBadge = CustomBadgeTone/);
  assert.match(dart, /static const announcementBanner = CustomBannerTone/);

  const rust = emitRustVariants(manifest, {
    source: "xds.variants.json",
    uiPath: "acme_ui",
    tokensPath: "acme_tokens",
  });
  assert.match(rust, /pub const BETA_BADGE: CustomBadgeTone/);
  assert.match(rust, /pub const ANNOUNCEMENT_BANNER: CustomBannerTone/);

  const swift = emitSwiftVariants(manifest, {
    name: "brand",
    source: "xds.variants.json",
    uiModule: "AcmeUI",
  });
  assert.match(swift, /public extension CustomBadgeTone/);
  assert.match(swift, /public extension CustomBannerTone/);

  const baseCatalog = JSON.parse(
    await readFile(join(root, "a2ui/generated/v1/catalog.json"), "utf8"),
  );
  const extended = JSON.parse(
    emitExtendedA2uiCatalog(baseCatalog, manifest, "https://shop.example.com/a2ui/v1/catalog.json"),
  );
  assert.deepEqual(extended["x-xds-extension"].variants.Badge, ["beta", "beta-quiet"]);
  assert.deepEqual(extended["x-xds-extension"].variants.Banner, ["announcement"]);
  const badgeEnum = extended.components.Badge.properties.tone.enum;
  assert.ok(badgeEnum.includes("beta") && badgeEnum.includes("beta-quiet"));
  const bannerEnum = extended.components.Banner.properties.tone.enum;
  assert.ok(bannerEnum.includes("announcement"));

  // Low contrast failure on Banner accent and Badge text is caught.
  const bad = structuredClone(manifestInput);
  bad.tokens.light["color.announce.accent"] = color("#dbeafe");
  const badResult = checkVariants(bad, model, contract).result;
  assert.equal(badResult.ok, false);
  assert.ok(badResult.failures.some((line) => line.startsWith("Banner.announcement (accent):")));
});

test("supports custom Text variants with WCAG contrast and emits all 8 formats", async () => {
  const color = (hex: string) => {
    const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
    const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
    const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
    return {
      $type: "color",
      $value: { colorSpace: "srgb", components: [r, g, b], alpha: 1, hex },
    };
  };
  const manifestInput = {
    schemaVersion: 1,
    contractVersion: contract.version,
    extensionId: "editorial",
    tokens: {
      light: {
        "color.editorial.kicker": color("#3730a3"),
      },
      dark: {
        "color.editorial.kicker": color("#c7d2fe"),
      },
      lightContrast: {
        "color.editorial.kicker": color("#312e81"),
      },
      darkContrast: {
        "color.editorial.kicker": color("#e0e7ff"),
      },
    },
    components: {
      Text: {
        variants: {
          eyebrow: {
            description: "Compact section kicker.",
            extends: "footnote",
            appearance: {
              fontWeight: "{font.weight.semibold}",
              letterSpacing: 0.8,
              color: "{color.editorial.kicker}",
            },
          },
          code: {
            description: "Monospaced inline technical value.",
            extends: "detail",
            appearance: {
              fontFamily: "{font.family.mono}",
            },
          },
          "eyebrow-large": {
            extends: "eyebrow",
            appearance: {
              fontSize: "{font.size.2xl}",
              lineHeight: "{font.line-height.tight}",
            },
          },
        },
      },
    },
  };

  const { result, manifest } = checkVariants(manifestInput, model, contract);
  assert.equal(result.ok, true, result.failures.join("\n"));
  assert.equal(manifest.textVariants.length, 3);
  assert.equal(manifest.textVariants[2]?.base, "footnote");
  assert.deepEqual(manifest.textVariants[2]?.chain, ["eyebrow", "footnote"]);
  assert.equal(manifest.textVariants[1]?.appearance.fontFamily, "mono");

  const web = emitWebVariants(manifest, { source: "xds.variants.json", importFrom: "@xds/react" });
  assert.match(web, /export const eyebrowText: CustomTextVariant<"eyebrow">/);
  assert.match(web, /export const codeText: CustomTextVariant<"code">/);
  assert.match(web, /export const textVariants:/);

  const rn = emitReactNativeVariants(manifest, {
    source: "xds.variants.json",
    importFrom: "@xds/react-native",
  });
  assert.match(rn, /eyebrowText/);

  const kotlin = emitKotlinVariants(manifest, {
    name: "brand",
    source: "xds.variants.json",
    packageName: "acme.variants",
    tokensPackage: "acme.tokens",
    uiPackage: "acme.ui",
  });
  assert.match(kotlin, /val EyebrowText = CustomTextVariant/);
  assert.match(kotlin, /TextFontSizeRef\.Xxl/);

  const dart = emitDartVariants(manifest, {
    name: "brand",
    source: "xds.variants.json",
    uiLibrary: "package:acme_ui/acme_ui.dart",
    tokensLibrary: "package:acme_ui/tokens.dart",
  });
  assert.match(dart, /static const eyebrowText = CustomTextVariant/);
  assert.match(dart, /TextFontSizeRef\.xxl/);

  const rust = emitRustVariants(manifest, {
    source: "xds.variants.json",
    uiPath: "acme_ui",
    tokensPath: "acme_tokens",
  });
  assert.match(rust, /pub const EYEBROW_TEXT: CustomTextVariant/);
  assert.match(rust, /TextFontSizeRef::Xxl/);

  const swift = emitSwiftVariants(manifest, {
    name: "brand",
    source: "xds.variants.json",
    uiModule: "AcmeUI",
  });
  assert.match(swift, /public extension CustomTextVariant/);
  assert.match(swift, /fontSize: \.xxl/);

  const baseCatalog = JSON.parse(
    await readFile(join(root, "a2ui/generated/v1/catalog.json"), "utf8"),
  );
  const extended = JSON.parse(
    emitExtendedA2uiCatalog(baseCatalog, manifest, "https://shop.example.com/a2ui/v1/catalog.json"),
  );
  assert.deepEqual(extended["x-xds-extension"].variants.Text, ["eyebrow", "code", "eyebrow-large"]);

  // Low contrast text color fails WCAG 4.5:1 on normal text.
  const bad = structuredClone(manifestInput);
  bad.tokens.light["color.editorial.kicker"] = color("#a5b4fc");
  const badResult = checkVariants(bad, model, contract).result;
  assert.equal(badResult.ok, false);
  assert.ok(badResult.failures.some((line) => line.startsWith("Text.eyebrow (color):")));

  // Invalid letterSpacing is rejected.
  const badTracking = structuredClone(manifestInput);
  badTracking.components.Text.variants.eyebrow.appearance.letterSpacing = 9;
  assert.throws(() => checkVariants(badTracking, model, contract), /letterSpacing/);
});

test("Card, Chip, and pointer-only Tooltip variants validate, check WCAG contrast, and emit across clients and A2UI", async () => {
  const color = (hex: string) => {
    const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
    const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
    const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
    return {
      $type: "color",
      $value: { colorSpace: "srgb", components: [r, g, b], alpha: 1, hex },
    };
  };
  const manifestInput = {
    schemaVersion: 1,
    contractVersion: contract.version,
    extensionId: "surfaces",
    tokens: {
      light: {
        "color.surface-card.bg": color("#f8fafc"),
        "color.surface-card.hover": color("#f1f5f9"),
        "color.surface-card.pressed": color("#e2e8f0"),
        "color.surface-chip.bg": color("#eef2ff"),
        "color.surface-chip.hover": color("#e0e7ff"),
        "color.surface-chip.pressed": color("#c7d2fe"),
        "color.surface-chip.text": color("#312e81"),
        "color.surface-tip.bg": color("#f8fafc"),
        "color.surface-tip.text": color("#0f172a"),
        "color.surface-tip.border": color("#475569"),
      },
      dark: {
        "color.surface-card.bg": color("#1e1b2e"),
        "color.surface-card.hover": color("#27233a"),
        "color.surface-card.pressed": color("#312c47"),
        "color.surface-chip.bg": color("#1e1b4b"),
        "color.surface-chip.hover": color("#312e81"),
        "color.surface-chip.pressed": color("#3730a3"),
        "color.surface-chip.text": color("#e0e7ff"),
        "color.surface-tip.bg": color("#1e293b"),
        "color.surface-tip.text": color("#f8fafc"),
        "color.surface-tip.border": color("#94a3b8"),
      },
    },
    components: {
      Card: {
        variants: {
          featured: {
            description: "Elevated tinted surface card.",
            extends: "standard",
            appearance: {
              background: "{color.surface-card.bg}",
              shadow: "{shadow.raised}",
              radius: "{radius.xl}",
              states: {
                hover: { background: "{color.surface-card.hover}" },
                pressed: { background: "{color.surface-card.pressed}" },
              },
            },
          },
          "featured-flat": {
            extends: "featured",
            appearance: {
              shadow: "none",
            },
          },
        },
      },
      Chip: {
        variants: {
          "filter-accent": {
            description: "Accent-tinted filter chip.",
            extends: "standard",
            appearance: {
              background: "{color.surface-chip.bg}",
              foreground: "{color.surface-chip.text}",
              radius: "{radius.md}",
              states: {
                hover: { background: "{color.surface-chip.hover}" },
                pressed: { background: "{color.surface-chip.pressed}" },
              },
            },
          },
        },
      },
      Tooltip: {
        variants: {
          surface: {
            description: "Bordered surface tooltip.",
            extends: "standard",
            appearance: {
              background: "{color.surface-tip.bg}",
              foreground: "{color.surface-tip.text}",
              borderColor: "{color.surface-tip.border}",
              shadow: "{shadow.subtle}",
            },
            contrast: { checkBorder: true },
          },
        },
      },
    },
  };

  const { result, manifest } = checkVariants(manifestInput, model, contract);
  assert.equal(result.ok, true, result.failures.join("\n"));
  assert.equal(manifest.cardVariants.length, 2);
  assert.equal(manifest.chipVariants.length, 1);
  assert.equal(manifest.tooltipVariants.length, 1);
  assert.deepEqual(manifest.cardVariants[1]?.chain, ["featured", "standard"]);
  assert.equal(manifest.tooltipVariants[0]?.clients.includes("web-react"), true);
  assert.equal(manifest.tooltipVariants[0]?.clients.includes("desktop-gpui"), true);

  // Web emits Card, Chip, and Tooltip; React Native omits Tooltip.
  const web = emitWebVariants(manifest, { source: "xds.variants.json", importFrom: "@xds/react" });
  assert.match(web, /export const featuredCard: CustomCardVariant<"featured">/);
  assert.match(web, /export const filterAccentChip: CustomChipVariant<"filter-accent">/);
  assert.match(web, /export const surfaceTooltip: CustomTooltipVariant<"surface">/);

  const rn = emitReactNativeVariants(manifest, {
    source: "xds.variants.json",
    importFrom: "@xds/react-native",
  });
  assert.match(rn, /featuredCard/);
  assert.match(rn, /filterAccentChip/);
  assert.doesNotMatch(rn, /CustomTooltipVariant/);

  // Compose, Flutter, Swift emit Card and Chip (not Tooltip); GPUI emits all three.
  const kotlin = emitKotlinVariants(manifest, {
    name: "brand",
    source: "xds.variants.json",
    packageName: "acme.variants",
    tokensPackage: "acme.tokens",
    uiPackage: "acme.ui",
  });
  assert.match(kotlin, /val FeaturedCard = CustomCardVariant/);
  assert.match(kotlin, /val FilterAccentChip = CustomChipVariant/);
  assert.doesNotMatch(kotlin, /Tooltip/);

  const dart = emitDartVariants(manifest, {
    name: "brand",
    source: "xds.variants.json",
    uiLibrary: "package:acme_ui/acme_ui.dart",
    tokensLibrary: "package:acme_ui/tokens.dart",
  });
  assert.match(dart, /static const featuredCard = CustomCardVariant/);
  assert.match(dart, /static const filterAccentChip = CustomChipVariant/);
  assert.doesNotMatch(dart, /Tooltip/);

  const rust = emitRustVariants(manifest, {
    source: "xds.variants.json",
    uiPath: "acme_ui",
    tokensPath: "acme_tokens",
  });
  assert.match(rust, /pub const FEATURED_CARD: CustomCardVariant/);
  assert.match(rust, /pub const FILTER_ACCENT_CHIP: CustomChipVariant/);
  assert.match(rust, /pub const SURFACE_TOOLTIP: CustomTooltipVariant/);

  const swift = emitSwiftVariants(manifest, {
    name: "brand",
    source: "xds.variants.json",
    uiModule: "AcmeUI",
  });
  assert.match(swift, /public extension CustomCardVariant/);
  assert.match(swift, /public extension CustomChipVariant/);
  assert.doesNotMatch(swift, /Tooltip/);

  // Core A2UI catalog extends Card & Chip; Pointer A2UI catalog extends Tooltip.
  const coreCatalog = JSON.parse(
    await readFile(join(root, "a2ui/generated/v1/catalog.json"), "utf8"),
  );
  const extendedCore = JSON.parse(
    emitExtendedA2uiCatalog(coreCatalog, manifest, "https://shop.example.com/a2ui/v1/catalog.json"),
  );
  assert.deepEqual(extendedCore["x-xds-extension"].variants.Card, ["featured", "featured-flat"]);
  assert.deepEqual(extendedCore["x-xds-extension"].variants.Chip, ["filter-accent"]);
  assert.equal(extendedCore["x-xds-extension"].variants.Tooltip, undefined);

  const pointerCatalog = JSON.parse(
    await readFile(join(root, "a2ui/generated/v1/pointer.json"), "utf8"),
  );
  const extendedPointer = JSON.parse(
    emitExtendedA2uiCatalog(
      pointerCatalog,
      manifest,
      "https://shop.example.com/a2ui/v1/pointer.json",
    ),
  );
  assert.deepEqual(extendedPointer["x-xds-extension"].variants.Tooltip, ["surface"]);
  assert.equal(extendedPointer["x-xds-extension"].variants.Card, undefined);

  // Reject touch-only client on Tooltip.
  const badTooltipClient = structuredClone(manifestInput);
  (badTooltipClient.components.Tooltip.variants.surface as Record<string, unknown>).clients = [
    "ios-swiftui",
  ];
  assert.throws(() => checkVariants(badTooltipClient, model, contract), /pointer-only/);

  // Reject transparent background on Tooltip.
  const badTooltipBg = structuredClone(manifestInput);
  badTooltipBg.components.Tooltip.variants.surface.appearance.background = "transparent";
  assert.throws(() => checkVariants(badTooltipBg, model, contract), /background/);

  // Reject low-contrast Card background (dark background in light mode fails text.primary/secondary).
  const badCardContrast = structuredClone(manifestInput);
  badCardContrast.tokens.light["color.surface-card.bg"] = color("#1e293b");
  const badCardResult = checkVariants(badCardContrast, model, contract).result;
  assert.equal(badCardResult.ok, false);
  assert.ok(badCardResult.failures.some((line) => line.startsWith("Card.featured (rest")));

  // Reject low-contrast Chip foreground.
  const badChipContrast = structuredClone(manifestInput);
  badChipContrast.tokens.light["color.surface-chip.text"] = color("#c7d2fe");
  const badChipResult = checkVariants(badChipContrast, model, contract).result;
  assert.equal(badChipResult.ok, false);
  assert.ok(badChipResult.failures.some((line) => line.startsWith("Chip.filter-accent (rest):")));
});
