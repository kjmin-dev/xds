/** What a WheelPicker needs to know of an option to stop on it. */
export type WheelStop = { value: string; disabled?: boolean };

/** The row under the middle of the wheel, for a wheel scrolled this far. */
export function wheelRow(offset: number, rowHeight: number, count: number): number {
  if (count <= 0 || rowHeight <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round(offset / rowHeight)));
}

/** The next option that can be chosen from `index`, going up or down by one; none at the end. */
export function wheelStep(
  options: readonly WheelStop[],
  index: number,
  delta: 1 | -1,
): number | undefined {
  for (let at = index + delta; at >= 0 && at < options.length; at += delta) {
    if (!options[at]?.disabled) return at;
  }
  return undefined;
}

/**
 * The option a wheel that stopped on `index` belongs on: that one, or the nearest that can be
 * chosen. Of two as near, the one further along from `from`, the way the wheel was turning.
 */
export function wheelSettles(
  options: readonly WheelStop[],
  index: number,
  from: number,
): number | undefined {
  if (options[index] && !options[index].disabled) return index;
  const onward = index < from ? -1 : 1;
  const ahead = wheelStep(options, index, onward);
  const behind = wheelStep(options, index, onward === 1 ? -1 : 1);
  if (ahead === undefined || behind === undefined) return ahead ?? behind;
  return Math.abs(behind - index) < Math.abs(ahead - index) ? behind : ahead;
}

/** What a wheel that came to rest does: the row it goes on to, and the value it reports, if any. */
export type WheelRest = { row: number; report?: string };

/**
 * A wheel came to rest at `offset`, turned from the row at `from`, the chosen value's. It
 * reports an option once: the value it already has is no news, whichever way the wheel got there.
 */
export function wheelRests(
  options: readonly WheelStop[],
  offset: number,
  rowHeight: number,
  from: number,
): WheelRest {
  const under = wheelRow(offset, rowHeight, options.length);
  // An app may choose an option that a person cannot, and the wheel stays on that too.
  const row = under === from ? from : wheelSettles(options, under, from);
  const option = row === undefined ? undefined : options[row];
  if (row === undefined || option === undefined || row === from) return { row: from };
  return { row, report: option.value };
}

/**
 * How far to scroll so that the row at `row` is under the middle, for a wheel at `offset`.
 * Nowhere while a finger turns it: where it comes to rest decides then.
 */
export function wheelFollows(
  row: number,
  rowHeight: number,
  offset: number,
  turning: boolean,
): number | undefined {
  const to = row * rowHeight;
  return turning || Math.abs(offset - to) < 1 ? undefined : to;
}
