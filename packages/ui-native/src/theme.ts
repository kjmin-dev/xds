import { defaultTheme, type Density, type MotionPreference, type Theme } from "@acme/tokens";
import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useSyncExternalStore,
} from "react";
import {
  type AccessibilityActionEvent,
  AccessibilityInfo,
  Platform,
  useColorScheme,
} from "react-native";
import { type Fonts, themeWithFonts } from "./fonts.ts";
import { contextMenuActions, opensContextMenu, type TriggerAction } from "./menuTrigger.ts";
import { ColorSchemeOverride } from "./scheme.ts";

export type { Fonts } from "./fonts.ts";
export type { Density, MotionPreference, Theme };

const ThemeContext = createContext<Theme>(defaultTheme);
const BaseThemeContext = createContext<Theme>(defaultTheme);
const FontsContext = createContext<Fonts | undefined>(undefined);

/** Standard contrast, or the more contrast a person asks for in the system's settings. */
export type Contrast = "standard" | "more";

const ContrastContext = createContext<Contrast | undefined>(undefined);
const DensityContext = createContext<Density>("comfortable");
export const MotionContext = createContext<MotionPreference | undefined>(undefined);

const compactThemes = new WeakMap<Theme, Theme>();

function themeWithDensity(base: Theme, density: Density): Theme {
  if (density !== "compact") return base;
  let compact = compactThemes.get(base);
  if (compact === undefined) {
    compact = {
      ...base,
      size: {
        ...base.size,
        pointer: base.size.compact.pointer,
        touch: base.size.compact.touch,
      },
    };
    compactThemes.set(base, compact);
  }
  return compact;
}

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
  contrast,
  density,
  motion,
  fonts,
  children,
}: {
  /** A full set of token values, such as one `xds export-theme --format react-native` writes. */
  theme?: Theme;
  /** Light or dark, whatever the system's setting. */
  scheme?: "light" | "dark";
  /** Standard or more contrast, whatever the system's setting. */
  contrast?: Contrast;
  /** Comfortable (default) or compact control density. */
  density?: Density;
  /** Standard or reduced motion, overriding the system's Reduce Motion setting. */
  motion?: MotionPreference;
  /**
   * The families the app has loaded to draw the components' text in. Without them, text is in
   * the platform's font: a theme's `font.family` names fonts for the web, and React Native
   * stops at a name it has not loaded.
   */
  fonts?: Fonts;
  children?: ReactNode;
}) {
  const outerBase = useContext(BaseThemeContext);
  const outerFonts = useContext(FontsContext);
  const outerDensity = useContext(DensityContext);
  const resolvedDensity = density ?? outerDensity;
  const drawnIn = fonts ?? outerFonts;
  // The outer theme already has the outer fonts; a theme of this one's own has none yet.
  const base = theme ?? outerBase;
  const withFonts =
    drawnIn !== undefined && (theme || fonts) ? themeWithFonts(base, drawnIn) : base;
  const value = themeWithDensity(withFonts, resolvedDensity);
  let tree: ReactNode = createElement(
    BaseThemeContext,
    { value: withFonts },
    createElement(ThemeContext, { value }, children),
  );
  if (fonts) tree = createElement(FontsContext, { value: fonts }, tree);
  if (scheme) tree = createElement(ColorSchemeOverride, { value: scheme }, tree);
  if (contrast) tree = createElement(ContrastContext, { value: contrast }, tree);
  if (density) tree = createElement(DensityContext, { value: density }, tree);
  if (motion) tree = createElement(MotionContext, { value: motion }, tree);
  return tree;
}

/** The layout density in effect: comfortable by default, or compact inside `<AcmeTheme density="compact">`. */
export function useDensity(): Density {
  return useContext(DensityContext);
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

/**
 * Whether the person asked the system for more contrast: Increase Contrast on iOS, which apps
 * read as darker system colors, High contrast text on Android, and `prefers-contrast: more` in a
 * browser. The setting is asked once and then followed, for every component of the app.
 */
const systemContrast = (() => {
  let more = false;
  let started = false;
  const listeners = new Set<() => void>();
  const set = (value: boolean) => {
    if (value === more) return;
    more = value;
    for (const listener of listeners) listener();
  };
  const start = () => {
    started = true;
    if (Platform.OS === "web") {
      // The library is typed for React Native, which has no DOM: this is the part of it used.
      const { matchMedia } = globalThis as {
        matchMedia?: (query: string) => {
          matches: boolean;
          addEventListener(type: "change", listener: (event: { matches: boolean }) => void): void;
        };
      };
      const query = matchMedia?.("(prefers-contrast: more)");
      if (!query) return;
      set(query.matches);
      query.addEventListener("change", (event) => set(event.matches));
      return;
    }
    // Each is in React Native's API only from a release, and the library supports older ones.
    if (
      Platform.OS === "ios" &&
      typeof AccessibilityInfo.isDarkerSystemColorsEnabled === "function"
    ) {
      AccessibilityInfo.isDarkerSystemColorsEnabled().then(set, () => {});
      AccessibilityInfo.addEventListener("darkerSystemColorsChanged", set);
    }
    if (
      Platform.OS === "android" &&
      typeof AccessibilityInfo.isHighTextContrastEnabled === "function"
    ) {
      AccessibilityInfo.isHighTextContrastEnabled().then(set, () => {});
      AccessibilityInfo.addEventListener("highTextContrastChanged", set);
    }
  };
  return {
    subscribe: (listener: () => void) => {
      if (!started) start();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    more: () => more,
  };
})();

/** The contrast in effect: the one an AcmeTheme sets, or the system's. */
export function useContrast(): Contrast {
  const forced = useContext(ContrastContext);
  const more = useSyncExternalStore(systemContrast.subscribe, systemContrast.more, () => false);
  return forced ?? (more ? "more" : "standard");
}

/** Each theme's colors at more contrast, in both modes, made once per theme. */
const moreColors = new WeakMap<Theme, Record<"light" | "dark", Colors>>();

/** The colors of a theme at more contrast: the tokens it changes, and the mode's for the others. */
function colorsAtMore(theme: Theme, scheme: "light" | "dark"): Colors {
  let both = moreColors.get(theme);
  if (both === undefined) {
    const { light, dark, more } = theme.colors;
    both = { light: { ...light, ...more?.light }, dark: { ...dark, ...more?.dark } };
    moreColors.set(theme, both);
  }
  return both[scheme];
}

/** The color tokens of the theme in effect, for the color scheme and the contrast in effect. */
export function useColors(): Colors {
  return useThemeAppearance().colors;
}

/**
 * Reads `theme`, `scheme`, `contrast` and resolved `colors` once for components that need more
 * than one of them, avoiding duplicate context and external-store subscriptions.
 */
export function useThemeAppearance(): {
  theme: Theme;
  scheme: "light" | "dark";
  contrast: Contrast;
  colors: Colors;
} {
  const theme = useTheme();
  const scheme = useScheme();
  const contrast = useContrast();
  const colors = contrast === "more" ? colorsAtMore(theme, scheme) : theme.colors[scheme];
  return { theme, scheme, contrast, colors };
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
 * The menu that a long press on a button opens, and its name. A Menu in context mode sets it
 * around its trigger: a Button and an IconButton take no long press of their own from an app.
 */
export const MenuLongPress = createContext<{ label: string; open: () => void } | undefined>(
  undefined,
);

/**
 * What a button spreads on its Pressable for the menu a long press opens, if it is the trigger
 * of one: the long press, and the action that stands in for it under a screen reader.
 */
export function useMenuLongPress(): {
  onLongPress?: () => void;
  accessibilityActions?: TriggerAction[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
} {
  const menu = useContext(MenuLongPress);
  if (!menu) return {};
  return {
    onLongPress: menu.open,
    accessibilityActions: contextMenuActions(menu.label),
    onAccessibilityAction: (event) => {
      if (opensContextMenu(event.nativeEvent.actionName)) menu.open();
    },
  };
}

/**
 * Whether the menu or the popover that a button opens is open. A Menu and a Popover set it
 * around their trigger, and the button says so to a screen reader; outside them a button opens
 * nothing and says nothing.
 */
export const MenuOpen = createContext<boolean | undefined>(undefined);

/**
 * What describes the fields a component is made of: the help or the error it shows once for them
 * all. A DateTimePicker sets it around its two fields, and each says it to a screen reader as it
 * would its own.
 */
export const FieldHint = createContext<string | undefined>(undefined);

/**
 * Has the control that clears a field take the place of its icon: a day with its year does not fit
 * beside both on a phone. A DateTimePicker sets it around the field of its day, which shares its row
 * with the one of its time.
 */
export const ClearOverIcon = createContext(false);

/**
 * How the newest message of a Conversation is said to a screen reader when it is complete: its
 * text, and whether more of it is still to come. A Conversation sets it around that message
 * alone, since only the message knows its text; elsewhere there is nothing to say.
 */
export const NewestMessage = createContext<
  ((text: string, incomplete: boolean) => void) | undefined
>(undefined);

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
