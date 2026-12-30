import {
  LABEL_LOCALES,
  LABEL_PRESETS,
  type LabelLocale,
  LOCALE_DIRECTION,
  type LocaleDirection,
} from "@acme/tokens";

export {
  LABEL_LOCALES,
  type LabelLocale,
  LOCALE_DIRECTION,
  type LocaleDirection,
} from "@acme/tokens";

/**
 * The names the components give their own parts, in English, by key: a banner's dismiss control,
 * a search field's clear control, a calendar's month buttons, the ends of a range. Every client
 * has the same keys and defaults, which `labels` in design/components.json lists;
 * `labels.test.ts` holds this to it.
 */
export const DEFAULT_LABELS = {
  // keep-sorted start
  approve: "Approve",
  approved: "Approved",
  assistant: "Assistant",
  attach: "Attach",
  back: "Back",
  breadcrumb: "Breadcrumb",
  browseFiles: "Choose files",
  cancel: "Cancel",
  choose: "Select…",
  clear: "Clear",
  close: "Close",
  collapse: "Collapse",
  collapseRow: "Collapse row",
  colorArea: "Color area",
  columns: "Columns",
  complete: "Complete",
  confirm: "Confirm",
  copied: "Copied",
  copy: "Copy",
  createOption: 'Create "{name}"',
  dateField: "{name} date",
  decrement: "Decrease",
  dismiss: "Dismiss",
  done: "Done",
  dropFiles: "Drop files here",
  edit: "Edit",
  editCell: "Edit cell",
  edited: "Edited",
  end: "End",
  expand: "Expand",
  expandRow: "Expand row",
  filterColumn: "Filter column",
  finish: "Finish",
  helpful: "Helpful",
  hexColor: "Hex color",
  hue: "Hue",
  increment: "Increase",
  jumpToLatest: "Jump to latest",
  model: "Model",
  moreActions: "More actions",
  moveColumn: "Move column",
  moveDown: "Move down",
  moveUp: "Move up",
  navigation: "Navigation",
  next: "Next",
  nextBranch: "Next branch",
  nextMonth: "Next month",
  nextPage: "Next page",
  nextSlide: "Next slide",
  noMatches: "No matches",
  notHelpful: "Not helpful",
  optional: "Optional",
  pagination: "Pagination",
  pinDigit: "Digit {index} of {length}",
  preview: "Preview",
  previousBranch: "Previous branch",
  previousMonth: "Previous month",
  previousPage: "Previous page",
  previousSlide: "Previous slide",
  reasoning: "Reasoning",
  refresh: "Refresh",
  regenerate: "Regenerate",
  reject: "Reject",
  rejected: "Rejected",
  removeItem: "Remove {name}",
  resizeColumn: "Resize column",
  resizePane: "Resize pane",
  riskHigh: "High risk",
  riskLow: "Low risk",
  riskMedium: "Medium risk",
  selectAll: "Select all",
  selectRow: "Select row",
  send: "Send",
  showLess: "Show less",
  showMore: "Show more",
  skip: "Skip",
  sortedAscending: "Sorted ascending",
  sortedDescending: "Sorted descending",
  sources: "Sources",
  start: "Start",
  stateCollapsed: "Collapsed",
  stateExpanded: "Expanded",
  stateLoading: "Loading",
  stateSelected: "Selected",
  statusError: "Error",
  statusPending: "Pending",
  statusRunning: "Running",
  statusSuccess: "Success",
  stepCompleted: "Completed",
  stepProgress: "Step {index} of {length}",
  stop: "Stop",
  system: "System",
  timeField: "{name} time",
  toolInput: "Input",
  toolOutput: "Output",
  trend: "{name} trend",
  user: "User",
  zoom: "Zoom",
  // keep-sorted end
} as const;

/**
 * The built-in labels in effect, by key. A library's `Labels` provider gives the components
 * inside it the ones it names, in the app's language, over those of the providers around it; a
 * label the app passes to a component wins over both.
 */
export type ComponentLabels = { -readonly [K in keyof typeof DEFAULT_LABELS]: string };

/** Built-in component label presets by BCP-47 locale tag, generated from `design/locales.json`. */
export const LABELS_BY_LOCALE: Readonly<Record<LabelLocale, Readonly<ComponentLabels>>> =
  LABEL_PRESETS;

/**
 * Resolves a BCP-47 locale tag (such as `"ko-KR"`, `"zh-CN"`, or `"ar-SA"`) to one of the
 * built-in `LabelLocale` presets, falling back to `"en"`.
 */
export function resolveLabelLocale(locale: string): LabelLocale {
  const normalized = locale.trim().replaceAll("_", "-").toLowerCase();
  if (!normalized) return "en";
  for (const tag of LABEL_LOCALES) {
    if (tag.toLowerCase() === normalized) return tag;
  }
  const parts = normalized.split("-").filter(Boolean);
  const language = parts[0];
  if (!language) return "en";
  if (language === "zh") {
    const subtags = parts.slice(1);
    if (
      subtags.length === 0 ||
      subtags.includes("hans") ||
      subtags.includes("cn") ||
      subtags.includes("sg")
    ) {
      return "zh-Hans";
    }
    return "en";
  }
  for (const tag of LABEL_LOCALES) {
    if (tag.toLowerCase() === language) return tag;
  }
  return "en";
}

/** `Step {index} of {length}` with its numbers, for the one at `index`, counted from 0. */
export function countLabel(template: string, index: number, length: number): string {
  return template.replaceAll("{index}", String(index + 1)).replaceAll("{length}", String(length));
}

/** Returns a fresh copy of the built-in component labels for a BCP-47 locale tag. */
export function labelsForLocale(locale: string): ComponentLabels {
  return { ...LABELS_BY_LOCALE[resolveLabelLocale(locale)] };
}

/** Returns the writing direction (`"ltr"` or `"rtl"`) for a BCP-47 locale tag. */
export function directionForLocale(locale: string): LocaleDirection {
  return LOCALE_DIRECTION[resolveLabelLocale(locale)];
}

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

/**
 * Resolves the labels provided by a `<Labels locale={...} value={...}>` wrapper:
 * `outer` -> `locale` preset (when provided) -> `value` overrides.
 */
export function resolveProvidedLabels(
  outer: ComponentLabels | undefined,
  locale: string | undefined,
  value: Partial<ComponentLabels> | undefined,
): ComponentLabels {
  const base = locale !== undefined ? labelsForLocale(locale) : outer;
  return mergeLabels(base, value);
}

/** A label that names a part after what it belongs to: `{name}` in the template is that name. */
export const nameLabel = (template: string, name: string): string =>
  template.replaceAll("{name}", name);
