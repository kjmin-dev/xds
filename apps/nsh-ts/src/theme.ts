// The theme of the app's own views: the design tokens in the mode, the contrast and the input
// the components are drawn with. The app keeps those here, as signals its views read, and
// hands each to the components through `Theme`, so both always draw the same theme.

import {
  type LaunchOptions,
  Theme,
  type ThemeContrast,
  type ThemeDensity,
  type ThemeDirection,
  type ThemeInput,
  type ThemeMode,
} from "@acme/ui-nsh";
import { colorScheme, computed, platform, setColorScheme, signal } from "nsh";
import { defaultTheme } from "../../../packages/tokens/src/index.ts";

const pinnedMode = signal<ThemeMode>("system");
const pinnedInput = signal<ThemeInput>("system");
const currentContrast = signal<ThemeContrast>("standard");
const currentDensity = signal<ThemeDensity>("comfortable");
const currentDirection = signal<ThemeDirection>("ltr");

// The components start at the system's contrast, which NSH tells Rust and not TSX.
void Theme.contrast().then((contrast) => currentContrast.set(contrast));

/** The color mode in effect: the system's until the app pins one. */
export const mode = (): "light" | "dark" => {
  const pinned = pinnedMode();
  return pinned === "system" ? colorScheme() : pinned;
};

/** What presses the components: a pointer on a desktop and a finger on a phone, until pinned. */
export const input = (): "pointer" | "touch" => {
  const pinned = pinnedInput();
  if (pinned !== "system") return pinned;
  return platform.desktop ? "pointer" : "touch";
};

export const contrast = (): ThemeContrast => currentContrast();
export const density = (): ThemeDensity => currentDensity();
export const direction = (): ThemeDirection => currentDirection();

export function setMode(next: ThemeMode): void {
  pinnedMode.set(next);
  Theme.setMode(next);
  // What the platform draws itself follows too: the status bar, an alert, a system menu.
  setColorScheme(next);
}

export function setInput(next: ThemeInput): void {
  pinnedInput.set(next);
  Theme.setInput(next);
}

export function setContrast(next: ThemeContrast): void {
  currentContrast.set(next);
  Theme.setContrast(next);
}

export function setDensity(next: ThemeDensity): void {
  currentDensity.set(next);
  Theme.setDensity(next);
}

export function setDirection(next: ThemeDirection): void {
  currentDirection.set(next);
  Theme.setDirection(next);
}

export function setLocale(tag: string): void {
  Theme.setLocale(tag);
  void Theme.direction().then((dir) => currentDirection.set(dir));
}

/** Reads CLI / `ACME_LAUNCH_ARGS` launch flags from Rust and applies any theme overrides. */
export async function applyLaunchOptions(): Promise<LaunchOptions> {
  const options = await Theme.launchOptions();
  if (options.mode) setMode(options.mode);
  if (options.contrast) setContrast(options.contrast);
  if (options.density) setDensity(options.density);
  if (options.locale) setLocale(options.locale);
  if (options.direction) setDirection(options.direction);
  if (options.input) setInput(options.input);
  return options;
}

/** Back to what the system and the platform say. */
export function resetTheme(): void {
  setMode("system");
  setInput("system");
  setContrast("standard");
  setDensity("comfortable");
  setDirection("ltr");
}

/** The colors of the mode and the contrast in effect. */
export const colors = computed(() => {
  const scheme = mode();
  const base = defaultTheme.colors[scheme];
  return contrast() === "more" ? { ...base, ...defaultTheme.colors.more[scheme] } : base;
});

export const { space, radius, border } = defaultTheme;
