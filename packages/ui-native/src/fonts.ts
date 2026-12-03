// The fonts an app gives AcmeTheme, laid over a theme's type roles. Apart from theme.ts, which
// reads the device's color scheme, so that a test can run it without React Native.

import type { Theme } from "@acme/tokens";

/**
 * The families an app has loaded for the components' text, by their names in React Native. One
 * name for every weight, for a family the platform chooses faces in by weight: a system family,
 * or one loaded with a face for each weight under one name. Or a name per weight the type roles
 * use, for fonts loaded a file at a time, as `expo-font` loads them, where each file is a family
 * of its own and `fontWeight` cannot choose between them; a weight left out takes `regular`.
 */
export type Fonts = string | { regular: string; medium?: string; semibold?: string; bold?: string };

const WEIGHTS = { 400: "regular", 500: "medium", 600: "semibold", 700: "bold" } as const;

// One theme per theme and fonts, so that `themed()` builds a component's styles once for them.
const withFonts = new WeakMap<Theme, Map<string, Theme>>();

/** `theme` with its type roles drawn in `fonts`. */
export function themeWithFonts(theme: Theme, fonts: Fonts): Theme {
  const key = JSON.stringify(fonts);
  let byFonts = withFonts.get(theme);
  if (!byFonts) {
    byFonts = new Map();
    withFonts.set(theme, byFonts);
  }
  let made = byFonts.get(key);
  if (!made) {
    const typography = Object.fromEntries(
      Object.entries(theme.typography).map(([role, style]) => {
        if (typeof fonts === "string") return [role, { ...style, fontFamily: fonts }];
        const weight = WEIGHTS[style.fontWeight as keyof typeof WEIGHTS] ?? "regular";
        // The family is the face: a weight as well would have Android draw it bolder still.
        return [role, { ...style, fontFamily: fonts[weight] ?? fonts.regular, fontWeight: 400 }];
      }),
    ) as unknown as Theme["typography"];
    made = { ...theme, typography };
    byFonts.set(key, made);
  }
  return made;
}
