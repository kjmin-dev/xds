/** A page, by its number from 1, or a gap that stands for the pages left out. */
export type PaginationEntry = number | "gap";

/**
 * The pages a Pagination shows between its steps: the first, the last, and the one shown, with
 * a gap for each run of pages left out. Never more than five, so the row keeps its width from
 * page to page and fits a phone held upright with the steps beside it. Near either end the
 * three pages there are shown, so a gap never stands for a single page beside the one shown.
 * The same as the web's (`paginationEntries` in `@acme/ui-core`).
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
