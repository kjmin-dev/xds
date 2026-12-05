/**
 * The names the components give their own parts, in English, by key: a banner's dismiss control,
 * a search field's clear control, a calendar's month buttons, the ends of a range. Every client
 * has the same keys and defaults, which `labels` in design/components.json lists;
 * `labels.test.ts` holds this to it.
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

/**
 * The built-in labels in effect, by key. A library's `Labels` provider gives the components
 * inside it the ones it names, in the app's language, over those of the providers around it; a
 * label the app passes to a component wins over both.
 */
export type ComponentLabels = { -readonly [K in keyof typeof DEFAULT_LABELS]: string };

/** The labels inside a provider: the outer ones, with those the inner one names replaced. */
export function mergeLabels(
  outer: ComponentLabels | undefined,
  inner: Partial<ComponentLabels> | undefined,
): ComponentLabels {
  const merged: ComponentLabels = { ...(outer ?? DEFAULT_LABELS) };
  for (const [key, value] of Object.entries(inner ?? {})) {
    // A key the app leaves undefined must not hide the outer provider's label.
    if (value !== undefined && key in DEFAULT_LABELS) merged[key as keyof ComponentLabels] = value;
  }
  return merged;
}
