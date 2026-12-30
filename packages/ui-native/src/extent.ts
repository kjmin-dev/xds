/**
 * The least and the greatest of `values`, `low` and `high`. Not `Math.min(...values)`: a call takes
 * no more than some 100,000 arguments, and a series may be longer.
 */
export function extent(
  values: readonly number[],
  low = Infinity,
  high = -Infinity,
): [low: number, high: number] {
  for (const value of values) {
    if (value < low) low = value;
    if (value > high) high = value;
  }
  return [low, high];
}
