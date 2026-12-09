// Browser-safe OKLCH luminance-matched theme generator and WCAG 2.2 contrast engine.
// Mirrors tools/design-build/src/make-theme.ts and contrast.ts with zero Node dependencies.

export type Rgb = readonly [number, number, number];

export type RampStep = {
  step: string;
  hex: string;
  components: [number, number, number];
};

export type ThemeRamps = {
  accent: Record<string, RampStep>;
  neutral: Record<string, RampStep>;
};

export type RadiusPreset = "sharp" | "default" | "round";

export type ThemeConfig = {
  name: string;
  accentHue: number;
  accentChroma: number;
  neutralHue: number;
  neutralChroma: number;
  radiusPreset: RadiusPreset;
};

export type SemanticModeColors = {
  backgroundBase: string;
  backgroundSurface: string;
  backgroundRaised: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textAccent: string;
  textOnAccent: string;
  borderDefault: string;
  borderStrong: string;
  borderFocus: string;
  accentDefault: string;
  accentHover: string;
  accentPressed: string;
  accentSubtle: string;
  controlDefault: string;
  controlHover: string;
};

export type SemanticTheme = {
  light: SemanticModeColors;
  dark: SemanticModeColors;
};

export type ContrastResult = {
  id: string;
  label: string;
  labelKo: string;
  minRatio: number;
  lightRatio: number;
  darkRatio: number;
  lightPass: boolean;
  darkPass: boolean;
  lightFg: string;
  lightBg: string;
  darkFg: string;
  darkBg: string;
};

export type CustomVariantConfig = {
  component: "Button" | "Badge" | "Banner" | "Card" | "Chip";
  name: string;
  lightBg: string;
  lightFg: string;
  darkBg: string;
  darkFg: string;
};

export type CustomVariantContrast = {
  lightRatio: number;
  darkRatio: number;
  minRatio: number;
  lightPass: boolean;
  darkPass: boolean;
};

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  name: "indigo",
  accentHue: 266,
  accentChroma: 1,
  neutralHue: 280,
  neutralChroma: 1,
  radiusPreset: "default",
};

export const THEME_PRESETS: ReadonlyArray<{
  label: string;
  config: ThemeConfig;
}> = [
  {
    label: "Indigo",
    config: DEFAULT_THEME_CONFIG,
  },
  {
    label: "Ocean",
    config: {
      name: "ocean",
      accentHue: 250,
      accentChroma: 0.95,
      neutralHue: 245,
      neutralChroma: 1.2,
      radiusPreset: "default",
    },
  },
  {
    label: "Forest",
    config: {
      name: "forest",
      accentHue: 158,
      accentChroma: 0.85,
      neutralHue: 160,
      neutralChroma: 0.9,
      radiusPreset: "default",
    },
  },
  {
    label: "Plum",
    config: {
      name: "plum",
      accentHue: 328,
      accentChroma: 0.95,
      neutralHue: 325,
      neutralChroma: 0.9,
      radiusPreset: "default",
    },
  },
  {
    label: "Sunset",
    config: {
      name: "sunset",
      accentHue: 38,
      accentChroma: 0.95,
      neutralHue: 52,
      neutralChroma: 1.0,
      radiusPreset: "default",
    },
  },
  {
    label: "Coral",
    config: {
      name: "coral",
      accentHue: 25,
      accentChroma: 0.9,
      neutralHue: 30,
      neutralChroma: 0.8,
      radiusPreset: "round",
    },
  },
];

// Reference sRGB components from design/themes/indigo.json.
const INDIGO_ACCENT: ReadonlyArray<readonly [string, Rgb]> = [
  ["50", [0.9333, 0.949, 1]],
  ["100", [0.8784, 0.9059, 1]],
  ["200", [0.7804, 0.8235, 0.9961]],
  ["300", [0.6471, 0.7059, 0.9882]],
  ["400", [0.5059, 0.549, 0.9725]],
  ["500", [0.3569, 0.3686, 0.9412]],
  ["600", [0.3098, 0.2745, 0.898]],
  ["700", [0.2627, 0.2196, 0.7922]],
  ["800", [0.2157, 0.1882, 0.6392]],
  ["900", [0.1922, 0.1804, 0.5059]],
  ["950", [0.1176, 0.1059, 0.2941]],
];

const INDIGO_NEUTRAL: ReadonlyArray<readonly [string, Rgb]> = [
  ["0", [1, 1, 1]],
  ["50", [0.9608, 0.9608, 0.9686]],
  ["100", [0.9255, 0.9255, 0.9412]],
  ["200", [0.8863, 0.8863, 0.9098]],
  ["300", [0.7882, 0.7882, 0.8196]],
  ["400", [0.6627, 0.6627, 0.7059]],
  ["500", [0.5176, 0.5176, 0.5608]],
  ["550", [0.4314, 0.4314, 0.4745]],
  ["600", [0.3608, 0.3608, 0.4]],
  ["700", [0.2667, 0.2667, 0.298]],
  ["800", [0.1725, 0.1725, 0.2]],
  ["850", [0.1333, 0.1333, 0.1569]],
  ["900", [0.0941, 0.0941, 0.1098]],
  ["950", [0.0549, 0.0549, 0.0667]],
];

export const ACCENT_STEPS = INDIGO_ACCENT.map(([step]) => step);
export const NEUTRAL_STEPS = INDIGO_NEUTRAL.map(([step]) => step);

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const linearLuminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

function oklchToLinear(l: number, c: number, hueDegrees: number): Rgb {
  const hue = (hueDegrees * Math.PI) / 180;
  const a = c * Math.cos(hue);
  const b = c * Math.sin(hue);
  const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ];
}

function linearToOklch([r, g, b]: Rgb): { l: number; c: number } {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b2 = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, b2) };
}

const inGamut = (rgb: Rgb) => rgb.every((channel) => channel >= -1e-4 && channel <= 1 + 1e-4);

function solveOklch(targetLuminance: number, wantedChroma: number, hue: number): Rgb {
  let chroma = Math.max(0, wantedChroma);
  for (let attempt = 0; attempt < 200; attempt += 1) {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 40; i += 1) {
      const mid = (low + high) / 2;
      if (linearLuminance(oklchToLinear(mid, chroma, hue)) < targetLuminance) low = mid;
      else high = mid;
    }
    const rgb = oklchToLinear((low + high) / 2, chroma, hue);
    if (inGamut(rgb) || chroma < 0.002) return rgb;
    chroma *= 0.96;
  }
  return oklchToLinear(0.5, 0, hue);
}

function linearToStep(step: string, linear: Rgb): RampStep {
  const bytes = linear.map((channel) =>
    Math.round(fromLinear(Math.min(1, Math.max(0, channel))) * 255),
  );
  const r = bytes[0] ?? 0;
  const g = bytes[1] ?? 0;
  const b = bytes[2] ?? 0;
  const round4 = (n: number) => Math.round((n / 255) * 10000) / 10000;
  return {
    step,
    components: [round4(r), round4(g), round4(b)],
    hex: `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`,
  };
}

function generateRamp(
  reference: ReadonlyArray<readonly [string, Rgb]>,
  hue: number,
  chromaScale: number,
): Record<string, RampStep> {
  const out: Record<string, RampStep> = {};
  for (const [step, srgb] of reference) {
    const linear: Rgb = [toLinear(srgb[0]), toLinear(srgb[1]), toLinear(srgb[2])];
    if (linear.every((c) => c === 1) || linear.every((c) => c === 0)) {
      out[step] = linearToStep(step, linear);
    } else {
      const solved = solveOklch(
        linearLuminance(linear),
        linearToOklch(linear).c * chromaScale,
        hue,
      );
      out[step] = linearToStep(step, solved);
    }
  }
  return out;
}

export function generateThemeRamps(config: ThemeConfig): ThemeRamps {
  return {
    accent: generateRamp(INDIGO_ACCENT, config.accentHue, config.accentChroma),
    neutral: generateRamp(INDIGO_NEUTRAL, config.neutralHue, config.neutralChroma),
  };
}

export function hexToRgb(hex: string): Rgb | null {
  const clean = hex.trim().replace(/^#/, "");
  const normalized =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return null;
  return [
    Number.parseInt(normalized.slice(0, 2), 16) / 255,
    Number.parseInt(normalized.slice(2, 4), 16) / 255,
    Number.parseInt(normalized.slice(4, 6), 16) / 255,
  ];
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return linearLuminance([toLinear(rgb[0]), toLinear(rgb[1]), toLinear(rgb[2])]);
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Rounds down to two decimal places so a failing ratio never prints as the threshold it misses. */
export function floor2(ratio: number): number {
  return Math.floor(ratio * 100) / 100;
}

export function resolveSemanticTheme(ramps: ThemeRamps): SemanticTheme {
  const a = (step: string) => ramps.accent[step]?.hex ?? "#4f46e5";
  const n = (step: string) => ramps.neutral[step]?.hex ?? "#ffffff";
  return {
    light: {
      backgroundBase: n("50"),
      backgroundSurface: n("0"),
      backgroundRaised: n("0"),
      textPrimary: n("900"),
      textSecondary: n("600"),
      textTertiary: n("550"),
      textAccent: a("600"),
      textOnAccent: "#ffffff",
      borderDefault: n("200"),
      borderStrong: n("500"),
      borderFocus: a("600"),
      accentDefault: a("600"),
      accentHover: a("700"),
      accentPressed: a("800"),
      accentSubtle: a("50"),
      controlDefault: n("100"),
      controlHover: n("200"),
    },
    dark: {
      backgroundBase: n("950"),
      backgroundSurface: n("900"),
      backgroundRaised: n("850"),
      textPrimary: n("50"),
      textSecondary: n("400"),
      textTertiary: n("500"),
      textAccent: a("300"),
      textOnAccent: "#ffffff",
      borderDefault: n("800"),
      borderStrong: n("500"),
      borderFocus: a("400"),
      accentDefault: a("500"),
      accentHover: a("600"),
      accentPressed: a("700"),
      accentSubtle: a("950"),
      controlDefault: n("800"),
      controlHover: n("700"),
    },
  };
}

export function evaluateThemeContrast(semantic: SemanticTheme): ContrastResult[] {
  const pairs: ReadonlyArray<{
    id: string;
    label: string;
    labelKo: string;
    minRatio: number;
    fg: keyof SemanticModeColors;
    bg: keyof SemanticModeColors;
  }> = [
    {
      id: "body-base",
      label: "Primary text on page",
      labelKo: "기본 텍스트 / 페이지 배경",
      minRatio: 4.5,
      fg: "textPrimary",
      bg: "backgroundBase",
    },
    {
      id: "secondary-surface",
      label: "Secondary text on surface",
      labelKo: "보조 텍스트 / 서피스 배경",
      minRatio: 4.5,
      fg: "textSecondary",
      bg: "backgroundSurface",
    },
    {
      id: "tertiary-surface",
      label: "Tertiary / placeholder on surface",
      labelKo: "플레이스홀더 / 서피스 배경",
      minRatio: 4.5,
      fg: "textTertiary",
      bg: "backgroundSurface",
    },
    {
      id: "accent-surface",
      label: "Accent link on surface",
      labelKo: "강조 링크 / 서피스 배경",
      minRatio: 4.5,
      fg: "textAccent",
      bg: "backgroundSurface",
    },
    {
      id: "on-accent",
      label: "Primary button label",
      labelKo: "Primary 버튼 텍스트",
      minRatio: 4.5,
      fg: "textOnAccent",
      bg: "accentDefault",
    },
    {
      id: "border-strong",
      label: "Field border on surface",
      labelKo: "입력 필드 테두리 / 서피스",
      minRatio: 3.0,
      fg: "borderStrong",
      bg: "backgroundSurface",
    },
    {
      id: "focus-ring",
      label: "Focus ring on surface",
      labelKo: "포커스 링 / 서피스",
      minRatio: 3.0,
      fg: "borderFocus",
      bg: "backgroundSurface",
    },
  ];

  return pairs.map((pair) => {
    const lightFg = semantic.light[pair.fg];
    const lightBg = semantic.light[pair.bg];
    const darkFg = semantic.dark[pair.fg];
    const darkBg = semantic.dark[pair.bg];
    const lightRatio = floor2(contrastRatio(lightFg, lightBg));
    const darkRatio = floor2(contrastRatio(darkFg, darkBg));
    return {
      id: pair.id,
      label: pair.label,
      labelKo: pair.labelKo,
      minRatio: pair.minRatio,
      lightRatio,
      darkRatio,
      lightPass: lightRatio >= pair.minRatio,
      darkPass: darkRatio >= pair.minRatio,
      lightFg,
      lightBg,
      darkFg,
      darkBg,
    };
  });
}

export function evaluateCustomVariant(variant: CustomVariantConfig): CustomVariantContrast {
  const minRatio = 4.5;
  const lightRatio = floor2(contrastRatio(variant.lightFg, variant.lightBg));
  const darkRatio = floor2(contrastRatio(variant.darkFg, variant.darkBg));
  return {
    lightRatio,
    darkRatio,
    minRatio,
    lightPass: lightRatio >= minRatio,
    darkPass: darkRatio >= minRatio,
  };
}

export function radiusValues(preset: RadiusPreset): {
  sm: number;
  md: number;
  lg: number;
  xl: number;
} {
  if (preset === "sharp") return { sm: 2, md: 4, lg: 6, xl: 8 };
  if (preset === "round") return { sm: 6, md: 10, lg: 16, xl: 22 };
  return { sm: 4, md: 8, lg: 12, xl: 16 };
}

export function buildThemeJson(config: ThemeConfig, ramps: ThemeRamps): string {
  const toRampJson = (ramp: Record<string, RampStep>) =>
    Object.fromEntries(Object.entries(ramp).map(([step, val]) => [step, val.hex]));
  const radii = radiusValues(config.radiusPreset);
  const doc: Record<string, unknown> = {
    $schema: "https://xds.studiocyf.app/schemas/theme.v1.json",
    schemaVersion: 1,
    name: config.name || "brand",
    ramps: {
      accent: toRampJson(ramps.accent),
      neutral: toRampJson(ramps.neutral),
    },
  };
  if (config.radiusPreset !== "default") {
    doc.foundation = {
      radius: {
        sm: radii.sm,
        md: radii.md,
        lg: radii.lg,
        xl: radii.xl,
      },
    };
  }
  return `${JSON.stringify(doc, null, 2)}\n`;
}

function dTCGColor(hex: string) {
  const rgb = hexToRgb(hex) ?? [0, 0, 0];
  const round3 = (n: number) => Math.round(n * 1000) / 1000;
  return {
    $type: "color",
    $value: {
      colorSpace: "srgb",
      components: [round3(rgb[0]), round3(rgb[1]), round3(rgb[2])],
      alpha: 1,
      hex: hex.toLowerCase(),
    },
  };
}

export function buildVariantsJson(variant: CustomVariantConfig): string {
  const slug =
    variant.name
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "custom";
  const bgToken = `color.${slug}.background`;
  const fgToken = `color.${slug}.text`;
  const isToneComponent = variant.component === "Badge" || variant.component === "Banner";
  const groupKey = isToneComponent ? "tones" : "variants";
  const extendsBase =
    variant.component === "Button"
      ? "primary"
      : variant.component === "Badge"
        ? "accent"
        : variant.component === "Banner"
          ? "info"
          : "standard";

  const appearance: Record<string, unknown> = {
    background: `{${bgToken}}`,
    foreground: `{${fgToken}}`,
  };
  if (variant.component === "Banner") {
    appearance.accent = `{${fgToken}}`;
  }

  const doc = {
    schemaVersion: 1,
    contractVersion: "1.5.0",
    extensionId: `${slug}-extension`,
    tokens: {
      light: {
        [bgToken]: dTCGColor(variant.lightBg),
        [fgToken]: dTCGColor(variant.lightFg),
      },
      dark: {
        [bgToken]: dTCGColor(variant.darkBg),
        [fgToken]: dTCGColor(variant.darkFg),
      },
    },
    components: {
      [variant.component]: {
        [groupKey]: {
          [slug]: {
            description: `Custom ${variant.component} ${isToneComponent ? "tone" : "variant"}.`,
            extends: extendsBase,
            appearance,
          },
        },
      },
    },
  };
  return `${JSON.stringify(doc, null, 2)}\n`;
}
