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

/** The classes of the row's root, which is what scrolls. */
export function tabsClass(fullWidth = false): string {
  return fullWidth ? "acme-tabs acme-tabs--full-width" : "acme-tabs";
}

/**
 * A tab's tabindex. Zag makes the selected tab the row's one stop for Tab and Shift+Tab. A tab
 * can have the focus without being selected, after a press that ended off it or from a script,
 * and the stop would then be another tab of the same row. While a tab has the focus it is the
 * stop, so that Tab and Shift+Tab leave the row from it.
 */
export function tabStopIndex<ZagTabIndex>(
  focusedValue: string | null,
  value: string,
  zagTabIndex: ZagTabIndex,
): ZagTabIndex | 0 | -1 {
  if (focusedValue === null) return zagTabIndex;
  return focusedValue === value ? 0 : -1;
}
