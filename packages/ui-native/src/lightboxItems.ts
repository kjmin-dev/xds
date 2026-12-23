/**
 * The item before or after the one at `index`, or `undefined` past either end: a viewer stops
 * there, so that a person knows when they have seen every item.
 */
export function itemStep(index: number, delta: 1 | -1, count: number): number | undefined {
  const next = index + delta;
  return next >= 0 && next < count ? next : undefined;
}
