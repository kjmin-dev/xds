import type { IconGlyph } from "@acme/tokens";

/** Tabs' props in every framework, short of `onChange`. */
export type TabsBaseProps<Value extends string> = {
  items: readonly { value: Value; label: string; icon?: IconGlyph }[];
  /** The selected tab. Leave it out for tabs that keep their own, from `defaultValue`. */
  value?: Value;
  /** The first tab of tabs that keep their own, without `value`. Defaults to the first. */
  defaultValue?: Value;
  /** Says what the tabs switch between, for assistive technology. */
  label: string;
  /** The tabs share the width equally instead of being as wide as their labels. */
  fullWidth?: boolean;
};

/** Selector for tab buttons inside a tablist. */
export const TAB_SELECTOR = '[role="tab"]';

/** The classes of the row's root, which is what scrolls. */
export function tabsClass(fullWidth = false): string {
  return fullWidth ? "acme-tabs acme-tabs--full-width" : "acme-tabs";
}

/**
 * A tab's tabindex. The focused tab (or selected tab when none is focused) is the row's single
 * stop for Tab and Shift+Tab.
 */
export function tabStopIndex<Fallback = 0 | -1>(
  focusedValue: string | null,
  value: string,
  fallback: Fallback,
): Fallback | 0 | -1 {
  if (focusedValue === null) return fallback;
  return focusedValue === value ? 0 : -1;
}

/** Measures the selected tab's horizontal offset and width relative to its tablist. */
export function measureTabIndicator(list: HTMLElement): { left: number; width: number } | null {
  const active = list.querySelector<HTMLElement>(`${TAB_SELECTOR}[aria-selected="true"]`);
  if (!active) return null;
  return { left: active.offsetLeft, width: active.offsetWidth };
}

export type TabIndicatorObserver = {
  /** Re-measures the active tab and updates `--left` and `--width`. */
  sync: (instant?: boolean) => void;
  /** Stops observing resizes. */
  disconnect: () => void;
};

/**
 * Keeps `.acme-tabs__indicator` aligned under the selected tab. First placement and container
 * resizes apply `[data-instant]` so the bar jumps into place; selection changes animate smoothly.
 */
export function observeTabIndicator(
  list: HTMLElement,
  indicator: HTMLElement,
): TabIndicatorObserver {
  let placed = false;
  const sync = (instant?: boolean) => {
    const rect = measureTabIndicator(list);
    if (!rect) {
      indicator.hidden = true;
      return;
    }
    if (instant || !placed) {
      indicator.setAttribute("data-instant", "");
    } else {
      indicator.removeAttribute("data-instant");
    }
    indicator.style.setProperty("--left", `${rect.left}px`);
    indicator.style.setProperty("--width", `${rect.width}px`);
    indicator.style.setProperty("--scale-x", String(rect.width));
    indicator.hidden = false;
    placed = true;
  };
  const observer =
    typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => sync(true));
  observer?.observe(list);
  sync(true);
  return {
    sync,
    disconnect: () => observer?.disconnect(),
  };
}
