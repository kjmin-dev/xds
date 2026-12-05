import type * as rating from "@zag-js/rating-group";
import { isControlled } from "./root.ts";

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

export function ratingValue(value: number | undefined, max: number, half: boolean) {
  const factor = half ? 2 : 1;
  return (
    Math.round(
      Math.min(max, Math.max(0, value !== undefined && Number.isFinite(value) ? value : 0)) *
        factor,
    ) / factor
  );
}
export function ratingOptions(
  props: RatingBaseProps,
  supplied: object = props,
): Omit<rating.Props, "id"> {
  const max =
    props.max !== undefined && Number.isFinite(props.max) ? Math.max(1, Math.floor(props.max)) : 5;
  const half = props.allowHalf ?? false;
  return {
    count: max,
    name: props.name,
    allowHalf: half,
    readOnly: props.readOnly,
    disabled: props.disabled,
    dir: globalThis.document?.documentElement.dir === "rtl" ? "rtl" : "ltr",
    value: isControlled(supplied, "value") ? ratingValue(props.value, max, half) : undefined,
    defaultValue: ratingValue(props.defaultValue, max, half),
    translations: { ratingValueText: (index) => `${index} / ${max}` },
  };
}

/** A touch can choose a half without a preceding hover event. */
export function ratingAtClick(
  event: { currentTarget: EventTarget | null; clientX: number; detail: number },
  index: number,
  half: boolean,
) {
  const star = event.currentTarget;
  if (!(star instanceof HTMLElement)) return index;
  star.focus({ preventScroll: true });
  if (!half || event.detail === 0) return index;
  const bounds = star.getBoundingClientRect();
  const before = event.clientX < bounds.left + bounds.width / 2;
  return before !== (getComputedStyle(star).direction === "rtl") ? index - 0.5 : index;
}
