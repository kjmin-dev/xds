import { defaultTheme, type Theme } from "@acme/tokens";
import { createContext, createElement, type ReactNode, useContext } from "react";
import { useColorScheme } from "react-native";
import { type Fonts, themeWithFonts } from "./fonts.ts";
import { ColorSchemeOverride } from "./scheme.ts";

export type { Fonts } from "./fonts.ts";
export type { Theme };

const ThemeContext = createContext<Theme>(defaultTheme);
const FontsContext = createContext<Fonts | undefined>(undefined);

/** The tokens in effect: the theme of the closest AcmeTheme, or the default one without one. */
export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/**
 * Gives the components inside it a theme, a color scheme, or both: around the whole app, or
 * around a part of a screen. What it is not given comes from the AcmeTheme around it, so one
 * inside another can change the scheme alone. Without any, the components take the default
 * theme and the system's color scheme.
 */
export function AcmeTheme({
  theme,
  scheme,
  fonts,
  children,
}: {
  /** A full set of token values, such as one `xds export-theme --format react-native` writes. */
  theme?: Theme;
  /** Light or dark, whatever the system's setting. */
  scheme?: "light" | "dark";
  /**
   * The families the app has loaded to draw the components' text in. Without them, text is in
   * the platform's font: a theme's `font.family` names fonts for the web, and React Native
   * stops at a name it has not loaded.
   */
  fonts?: Fonts;
  children?: ReactNode;
}) {
  const outer = useTheme();
  const outerFonts = useContext(FontsContext);
  const drawnIn = fonts ?? outerFonts;
  // The outer theme already has the outer fonts; a theme of this one's own has none yet.
  const base = theme ?? outer;
  const value = drawnIn !== undefined && (theme || fonts) ? themeWithFonts(base, drawnIn) : base;
  const themedTree = createElement(ThemeContext, { value }, children);
  const tree: ReactNode = fonts
    ? createElement(FontsContext, { value: fonts }, themedTree)
    : themedTree;
  return scheme ? createElement(ColorSchemeOverride, { value: scheme }, tree) : tree;
}

/**
 * A hook that gives what `make` builds from the theme in effect, such as a component's style
 * sheet. It is built once per theme, so a component that renders again gets the same object.
 */
export function themed<T>(make: (theme: Theme) => T): () => T {
  const built = new WeakMap<Theme, T>();
  return function useThemed() {
    const theme = useTheme();
    let value = built.get(theme);
    if (value === undefined) {
      value = make(theme);
      built.set(theme, value);
    }
    return value;
  };
}

/** The system's color scheme, or the one an AcmeTheme or a ColorSchemeOverride sets. */
export function useScheme(): "light" | "dark" {
  const forced = useContext(ColorSchemeOverride);
  const system = useColorScheme();
  return (forced ?? system) === "dark" ? "dark" : "light";
}

/** The color tokens of the theme in effect, for the color scheme in effect. */
export function useColors(): Colors {
  return useTheme().colors[useScheme()];
}

export type Colors = Theme["colors"]["light"];

/**
 * The color that icons and text take when they are given none. React Native hands no color down
 * from a view to what is inside it, so a container that tints its content says so here.
 */
export const ContentColor = createContext<string | undefined>(undefined);

/**
 * Whether a component is drawn inside the library's `Text`, where it takes the type style of the
 * sentence around it. React Native's own answer to this is `unstable_` and react-native-web,
 * which draws the documentation's examples, does not export it.
 */
export const InText = createContext(false);

/**
 * Whether the menu or the popover that a button opens is open. A Menu and a Popover set it
 * around their trigger, and the button says so to a screen reader; outside them a button opens
 * nothing and says nothing.
 */
export const MenuOpen = createContext<boolean | undefined>(undefined);

export type Control = Theme["size"]["touch"];

/** The control sizes of the theme in effect. Phones and tablets are used with fingers. */
export function useControl(): Control {
  return useTheme().size.touch;
}

export type ControlSize = "sm" | "md" | "lg";

/** The height of a control of a size. */
export function controlHeight(control: Control, size: ControlSize): number {
  switch (size) {
    case "sm":
      return control.controlSm;
    case "md":
      return control.controlMd;
    case "lg":
      return control.controlLg;
  }
}
