import { chevronLeft, chevronRight } from "@acme/tokens/icons";

/** Pagination's props in every framework, short of its change handler. */
export type PaginationBaseProps = {
  /** How many pages there are. */
  count: number;
  /**
   * The page shown, from 1. Given at all, even as `undefined`, the app keeps it and changes it
   * in `onChange`; otherwise the pagination keeps its own, from `defaultValue`.
   */
  value?: number;
  /** The page shown first when the pagination keeps its own. Defaults to 1. */
  defaultValue?: number;
  /**
   * Names the pagination's navigation landmark for assistive technology: `pagination` from the
   * closest `Labels`, "Pagination" in English, unless it is given.
   */
  label?: string;
  /** Names the step back a page: `previousPage` from the closest `Labels` unless it is given. */
  previousLabel?: string;
  /** Names the step on a page: `nextPage` from the closest `Labels` unless it is given. */
  nextLabel?: string;
};

/** A page, by its number from 1, or a gap that stands for the pages left out. */
export type PaginationEntry = number | "gap";

/**
 * The pages a Pagination shows between its steps: the first, the last, and the one shown, with
 * a gap for each run of pages left out. Never more than five, so the row keeps its width from
 * page to page and fits a phone held upright with the steps beside it. Near either end the
 * three pages there are shown, so a gap never stands for a single page beside the one shown.
 */
export function paginationEntries(value: number, count: number): PaginationEntry[] {
  const last = Math.max(0, Math.floor(count));
  if (last <= 5) return Array.from({ length: last }, (_, index) => index + 1);
  const page = clampPage(value, last);
  if (page <= 3) return [1, 2, 3, "gap", last];
  if (page >= last - 2) return [1, "gap", last - 2, last - 1, last];
  return [1, "gap", page, "gap", last];
}

/** The page shown, kept between the first and the last: an app may give one past the end. */
export function clampPage(value: number, count: number): number {
  return Math.min(Math.max(1, Math.floor(value)), Math.max(1, Math.floor(count)));
}

/**
 * The classes of a Pagination's parts beside its root, `acme-pagination`, a `<nav>`: the row,
 * a page, a gap, and the steps back and on.
 */
export const PAGINATION_PARTS = {
  list: "acme-pagination__list",
  page: "acme-pagination__page",
  gap: "acme-pagination__gap",
  step: "acme-pagination__step",
} as const;

/**
 * The steps' chevrons, which point back and on, so they mirror in a right-to-left layout. `sm`
 * is the icon of a small control.
 */
export const PAGINATION_STEPS = {
  previous: chevronLeft,
  next: chevronRight,
  size: "sm",
} as const;
