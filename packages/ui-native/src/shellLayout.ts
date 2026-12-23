/** How much room an AppShell has: a phone's, a small tablet's, a large one's. */
export type SizeClass = "compact" | "medium" | "expanded";

/** The widths, in points, at which a shell is no longer compact and no longer medium. */
const MEDIUM = 600;
const EXPANDED = 840;

export function sizeClassOf(width: number): SizeClass {
  return width < MEDIUM ? "compact" : width < EXPANDED ? "medium" : "expanded";
}

/** Which navigation a shell of a size draws, of those the app gave it. */
export type ShellParts = {
  /** Beside the content. */
  beside: "sidebar" | "navigationRail" | undefined;
  /** Under the content. */
  tabBar: boolean;
  /** In the drawer. */
  drawer: "drawer" | "sidebar" | undefined;
};

export function shellParts(
  sizeClass: SizeClass,
  given: { sidebar: boolean; navigationRail: boolean; tabBar: boolean; drawer: boolean },
): ShellParts {
  const own = given.drawer ? "drawer" : undefined;
  if (sizeClass === "compact") {
    return {
      beside: undefined,
      tabBar: given.tabBar,
      drawer: own ?? (given.sidebar && !given.tabBar ? "sidebar" : undefined),
    };
  }
  const [first, second] =
    sizeClass === "medium"
      ? (["navigationRail", "sidebar"] as const)
      : (["sidebar", "navigationRail"] as const);
  const beside = given[first] ? first : given[second] ? second : undefined;
  // An app that has only a tab bar is not left without its navigation.
  return { beside, tabBar: given.tabBar && beside === undefined, drawer: own };
}

type Edges = { top: number; right: number; bottom: number; left: number };

/**
 * How much of the shell's edges the status bar, the home indicator and a camera cover, for a
 * shell in this part of the window. One that an app puts lower, or inside a safe area, is covered
 * by less, or by nothing.
 */
export function shellInsets(
  insets: Edges,
  frame: { x: number; y: number; width: number; height: number },
  window: { width: number; height: number },
): Edges {
  const covered = (inset: number, away: number) => Math.max(0, inset - Math.max(0, away));
  return {
    top: covered(insets.top, frame.y),
    left: covered(insets.left, frame.x),
    bottom: covered(insets.bottom, window.height - frame.y - frame.height),
    right: covered(insets.right, window.width - frame.x - frame.width),
  };
}

/**
 * What closes the open drawer: a press beside it, the back button, and a screen reader's
 * gesture. Each asks the app, which holds whether it is open.
 */
export function drawerClosers(onOpenChange: ((open: boolean) => void) | undefined) {
  const close = () => onOpenChange?.(false);
  return {
    scrim: { onPress: close },
    window: { onRequestClose: close },
    panel: { onAccessibilityEscape: close },
  };
}
