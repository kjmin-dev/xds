export type RatingSize = "sm" | "md" | "lg";

export type RatingBaseProps = {
  label: string;
  value?: number;
  defaultValue?: number;
  max?: number;
  allowHalf?: boolean;
  size?: RatingSize;
  readOnly?: boolean;
  disabled?: boolean;
  name?: string;
};

export function ratingMax(max: number | undefined): number {
  return max !== undefined && Number.isFinite(max) ? Math.max(1, Math.floor(max)) : 5;
}

export function ratingItems(max: number): number[] {
  return Array.from({ length: max }, (_, index) => index + 1);
}

export function ratingStep(half: boolean): number {
  return half ? 0.5 : 1;
}

export function ratingValue(value: number | undefined, max: number, half: boolean): number {
  const factor = half ? 2 : 1;
  return (
    Math.round(
      Math.min(max, Math.max(0, value !== undefined && Number.isFinite(value) ? value : 0)) *
        factor,
    ) / factor
  );
}

export type RatingStarState = {
  highlighted: boolean;
  half: boolean;
  checked: boolean;
  tabIndex: number;
  label: string;
};

/**
 * State and ARIA attributes for star `index` (1-based) in a rating group. A rating is a single
 * tab stop on its checked star (or the first star when empty), and disabled stars have no stop.
 */
export function ratingStarState(
  index: number,
  value: number,
  hovered: number | null,
  max: number,
  options?: { readOnly?: boolean; disabled?: boolean },
): RatingStarState {
  const display = hovered ?? value;
  const highlighted = display >= index - 0.5;
  const half = highlighted && display < index;
  const checked = Math.ceil(value) === index;
  const tabIndex = options?.disabled ? -1 : value === 0 ? (index === 1 ? 0 : -1) : checked ? 0 : -1;
  const labelValue = half && value === index - 0.5 ? index - 0.5 : index;
  return {
    highlighted,
    half,
    checked,
    tabIndex,
    label: `${labelValue} / ${max}`,
  };
}

/**
 * Next rating value for a keyboard navigation key, or `undefined` when the key is not handled.
 * `Home` sets `0` (matching all native clients); `End` sets `max`.
 */
export function ratingKeyNext(
  current: number,
  key: string,
  max: number,
  half: boolean,
  rtl: boolean,
): number | undefined {
  const step = ratingStep(half);
  const forward = rtl ? "ArrowLeft" : "ArrowRight";
  const backward = rtl ? "ArrowRight" : "ArrowLeft";
  if (key === forward || key === "ArrowUp") return Math.min(max, current + step);
  if (key === backward || key === "ArrowDown") return Math.max(0, current - step);
  if (key === "Home") return 0;
  if (key === "End") return max;
  return undefined;
}

/** 1-based star index that should receive focus after `value` changes via keyboard. */
export function ratingFocusIndex(value: number, max: number): number {
  return value <= 0 ? 1 : Math.min(max, Math.ceil(value));
}

/** Rating value under a pointer hover event on star `index`. */
export function ratingAtPointer(
  event: { currentTarget: EventTarget | null; clientX: number },
  index: number,
  half: boolean,
): number {
  if (!half) return index;
  const star = event.currentTarget;
  if (!(star instanceof HTMLElement)) return index;
  const bounds = star.getBoundingClientRect();
  const before = event.clientX < bounds.left + bounds.width / 2;
  return before !== (getComputedStyle(star).direction === "rtl") ? index - 0.5 : index;
}

/** A touch can choose a half without a preceding hover event. */
export function ratingAtClick(
  event: { currentTarget: EventTarget | null; clientX: number; detail: number },
  index: number,
  half: boolean,
): number {
  const star = event.currentTarget;
  if (!(star instanceof HTMLElement)) return index;
  star.focus({ preventScroll: true });
  if (!half || event.detail === 0) return index;
  return ratingAtPointer(event, index, half);
}
