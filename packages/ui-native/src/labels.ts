// The names the components give their own parts, in the app's language: a sheet's close button,
// a top bar's back button, a banner's dismiss button. The web libraries', Compose's, Flutter's
// and GPUI's `Labels` take the same keys, with the same English defaults.

import { createContext, createElement, type ReactNode, useContext, useMemo } from "react";

/**
 * The English labels, by key. `labels` in design/components.json lists the same keys and
 * defaults; `labels.test.ts` holds this to it.
 */
export const DEFAULT_LABELS = {
  // keep-sorted start
  back: "Back",
  breadcrumb: "Breadcrumb",
  browseFiles: "Choose files",
  clear: "Clear",
  close: "Close",
  collapse: "Collapse",
  colorArea: "Color area",
  decrement: "Decrease",
  dismiss: "Dismiss",
  done: "Done",
  dropFiles: "Drop files here",
  end: "End",
  expand: "Expand",
  hexColor: "Hex color",
  hue: "Hue",
  increment: "Increase",
  nextMonth: "Next month",
  nextPage: "Next page",
  nextSlide: "Next slide",
  noMatches: "No matches",
  pagination: "Pagination",
  pinDigit: "Digit {index} of {length}",
  previousMonth: "Previous month",
  previousPage: "Previous page",
  previousSlide: "Previous slide",
  removeItem: "Remove {name}",
  resizePane: "Resize pane",
  sortedAscending: "Sorted ascending",
  sortedDescending: "Sorted descending",
  start: "Start",
  stepCompleted: "Completed",
  // keep-sorted end
} as const;

/** The built-in labels in effect, by key. */
export type ComponentLabels = { -readonly [K in keyof typeof DEFAULT_LABELS]: string };

/** The labels inside a provider: the outer ones, with those the inner one names replaced. */
export function mergeLabels(
  outer: ComponentLabels,
  inner: Partial<ComponentLabels> | undefined,
): ComponentLabels {
  const merged: ComponentLabels = { ...outer };
  for (const [key, value] of Object.entries(inner ?? {})) {
    // A key the app leaves undefined must not hide the outer provider's label.
    if (value !== undefined && key in DEFAULT_LABELS) merged[key as keyof ComponentLabels] = value;
  }
  return merged;
}

const LabelsContext = createContext<ComponentLabels>(DEFAULT_LABELS);

/**
 * Gives the components inside it the names of their own parts: `<Labels value={{ close: "닫기",
 * back: "뒤로" }}>`. A label passed to a component wins. One inside another replaces only the
 * labels it names. The sheets that a Select, a Menu or a date picker opens take theirs from it
 * too.
 */
export function Labels({
  value,
  children,
}: {
  value: Partial<ComponentLabels>;
  children?: ReactNode;
}) {
  const outer = useContext(LabelsContext);
  // An app usually writes `value` inline, a new object on every render: compared by the text it
  // holds, it does not hand every component inside a new context value each time.
  const key = JSON.stringify(value);
  const merged = useMemo(
    () => mergeLabels(outer, JSON.parse(key) as Partial<ComponentLabels>),
    [outer, key],
  );
  return createElement(LabelsContext, { value: merged }, children);
}

/** The labels the closest `Labels` gives, or the English ones. */
export function useLabels(): ComponentLabels {
  return useContext(LabelsContext);
}
