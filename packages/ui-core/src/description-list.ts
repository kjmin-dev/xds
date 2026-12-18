export type DescriptionListLayout = "stacked" | "horizontal" | "grid";

export type DescriptionItem = {
  /** Optional stable key when terms repeat. */
  id?: string;
  term: string;
  description: string;
};

/** DescriptionList's props in every framework. */
export type DescriptionListBaseProps = {
  items: readonly DescriptionItem[];
  /** Layout of each term/description pair. Defaults to `"stacked"`. */
  layout?: DescriptionListLayout;
  /** Number of columns when `layout` is `"grid"` (1..3). Defaults to 2. */
  columns?: number;
};

/** Clamps grid column count to the supported 1..3 range. */
export function clampDescriptionColumns(columns: number | undefined): 1 | 2 | 3 {
  if (columns === undefined || !Number.isFinite(columns)) return 2;
  if (columns <= 1) return 1;
  if (columns >= 3) return 3;
  return 2;
}

export function descriptionListClass(options: {
  layout?: DescriptionListLayout | undefined;
  columns?: number | undefined;
}): string {
  const layout = options.layout ?? "stacked";
  if (layout === "grid") {
    const cols = clampDescriptionColumns(options.columns);
    return `acme-description-list acme-description-list--grid acme-description-list--cols-${cols}`;
  }
  return `acme-description-list acme-description-list--${layout}`;
}

export const DESCRIPTION_LIST_PARTS = {
  item: "acme-description-list__item",
  term: "acme-description-list__term",
  description: "acme-description-list__description",
} as const;
