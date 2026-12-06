/** The stars a rating draws: `max` as a whole number, at least one, and five when it is no number. */
export function ratingCount(max: number): number {
  return Number.isFinite(max) ? Math.max(1, Math.floor(max)) : 5;
}

/** The value a rating can hold that is nearest `value`: a whole star, or half of one. */
export function snapRating(value: number, count: number, allowHalf: boolean): number {
  const step = allowHalf ? 0.5 : 1;
  const inside = Math.max(0, Math.min(count, Number.isFinite(value) ? value : 0));
  return Math.round(inside / step) * step;
}

/**
 * What a press on the star at `index` chooses. The half of the star the reading starts on
 * chooses half of it, where a rating holds halves.
 */
export function ratingAt(index: number, leading: boolean, allowHalf: boolean): number {
  return index + (allowHalf && leading ? 0.5 : 1);
}

/**
 * What a screen reader is told a rating holds. React Native keeps `now` as a whole number on
 * both platforms and iOS reads it as a share of `max`, so two and a half stars of five would be
 * read as 40 percent: the text says the rating as it is drawn.
 */
export function ratingAccessibilityValue(
  value: number,
  count: number,
): { min: number; max: number; now: number; text: string } {
  return { min: 0, max: count, now: value, text: `${value} / ${count}` };
}
