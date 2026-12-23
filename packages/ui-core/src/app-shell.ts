/** How much room a shell has: a phone's, a small tablet's, a large screen's. */
export type AppShellSizeClass = "compact" | "medium" | "expanded";

export type AppShellBaseProps = {
  title?: string;
  /** Whether the drawer is open. The shell never opens or closes it itself: this decides. */
  drawerOpen?: boolean;
  /** `auto`, the default, goes by the shell's own width, not the window's. */
  sizeClass?: "auto" | AppShellSizeClass;
};

export const APP_SHELL_PARTS = {
  root: "acme-app-shell",
  header: "acme-app-shell__header",
  title: "acme-app-shell__title",
  body: "acme-app-shell__body",
  sidebar: "acme-app-shell__sidebar",
  rail: "acme-app-shell__rail",
  main: "acme-app-shell__main",
  tabBar: "acme-app-shell__tab-bar",
} as const;

/**
 * The widths at which a shell is no longer compact and no longer medium. The container queries of
 * app-shell.css have the same ones: a container query takes no custom property.
 */
const MEDIUM = 600;
const EXPANDED = 840;

export function appShellSizeClass(width: number): AppShellSizeClass {
  return width < MEDIUM ? "compact" : width < EXPANDED ? "medium" : "expanded";
}

/** Which of its navigations an app gives a shell. */
export type AppShellSlots = {
  sidebar: boolean;
  navigationRail: boolean;
  tabBar: boolean;
  drawer: boolean;
};

/**
 * The size classes each navigation is shown in, as the `data-shown` of its element. All of them
 * stay on the page and the stylesheet shows the one that fits, so the first paint is right before
 * any script has measured, and neither the content nor the navigation loses its state as the
 * shell is resized.
 */
export function appShellNavigation(given: AppShellSlots) {
  const { sidebar, navigationRail } = given;
  const list = (...sizes: (AppShellSizeClass | false)[]) => sizes.filter(Boolean).join(" ");
  const beside = sidebar || navigationRail;
  return {
    sidebar: list(!navigationRail && "medium", "expanded"),
    navigationRail: list("medium", !sidebar && "expanded"),
    // An app that has only a tab bar is not left without its navigation.
    tabBar: list("compact", !beside && "medium", !beside && "expanded"),
  };
}

/**
 * What the drawer holds: the app's own, or, in a compact shell without a tab bar, the sidebar
 * there is no room for.
 */
export function appShellDrawer(
  sizeClass: AppShellSizeClass | undefined,
  given: AppShellSlots,
): "drawer" | "sidebar" | undefined {
  if (given.drawer) return "drawer";
  return sizeClass === "compact" && given.sidebar && !given.tabBar ? "sidebar" : undefined;
}

/**
 * Calls `onChange` with the size class of `shell` at once and each time its width changes it, and
 * returns what stops it. It reads the width inside the shell's border, as a container query does.
 */
export function watchAppShellSize(
  shell: HTMLElement,
  onChange: (sizeClass: AppShellSizeClass) => void,
): () => void {
  let last: AppShellSizeClass | undefined;
  const measure = (width: number) => {
    // A shell that is not shown, as in a closed tab panel, has no size of its own to report.
    if (width === 0) return;
    const next = appShellSizeClass(width);
    if (next !== last) onChange((last = next));
  };
  measure(shell.clientWidth);
  const observer = new ResizeObserver(([entry]) => {
    if (entry) measure(entry.contentRect.width);
  });
  observer.observe(shell);
  return () => observer.disconnect();
}
