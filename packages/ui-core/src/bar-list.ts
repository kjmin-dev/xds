export type BarListTone = "accent" | "neutral" | "success" | "warning" | "danger";
export type BarListSize = "sm" | "md";

export type BarListItem = {
  /** Stable identifier for the item. */
  id: string;
  /** Visible row label. */
  label: string;
  /** Numeric value determining the bar's proportional width. */
  value: number;
  /** Shown in place of the value, which is otherwise written as the page's language does. */
  formattedValue?: string;
};

/** BarList's props in every framework, short of event handlers. */
export type BarListBaseProps = {
  /** Accessible name for the bar list. */
  label: string;
  /** Items rendered as horizontal proportional bars. */
  items: readonly BarListItem[];
  /** Explicit upper bound for bar widths; defaults to the largest item value. */
  max?: number;
  /** Semantic color tone. Defaults to `"accent"`. */
  tone?: BarListTone;
  /** Row height density. Defaults to `"md"`. */
  size?: BarListSize;
  /** Displays each item's value on the trailing edge. Defaults to `true`. */
  showValues?: boolean;
  /** Sorts items descending by value when `true`. Defaults to `false`. */
  sort?: boolean;
};

export type BarListRow = {
  readonly item: BarListItem;
  readonly percent: number;
  readonly displayValue: string;
};

/** Normalizes items into sorted (if requested) rows with clamped 0..100 bar percentages. */
export function barListRows(
  items: readonly BarListItem[],
  max?: number,
  sort = false,
): BarListRow[] {
  const ordered = sort ? [...items].sort((a, b) => b.value - a.value) : [...items];
  // As the date pickers do: in the page's language, and in English on a server.
  const locale = typeof navigator === "undefined" ? "en-US" : navigator.language;
  const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const peak =
    max !== undefined && Number.isFinite(max) && max > 0
      ? max
      : ordered.reduce(
          (acc, item) => (Number.isFinite(item.value) ? Math.max(acc, item.value) : acc),
          0,
        );
  return ordered.map((item) => {
    const safe = Number.isFinite(item.value) ? Math.max(0, item.value) : 0;
    const percent = peak > 0 ? Math.min(100, Math.max(0, (safe / peak) * 100)) : 0;
    return {
      item,
      percent: Math.round(percent * 100) / 100,
      displayValue: item.formattedValue ?? numbers.format(item.value),
    };
  });
}

export const BAR_LIST_PARTS = {
  root: "acme-bar-list",
  row: "acme-bar-list__row",
  button: "acme-bar-list__button",
  bar: "acme-bar-list__bar",
  content: "acme-bar-list__content",
  label: "acme-bar-list__label",
  value: "acme-bar-list__value",
} as const;
