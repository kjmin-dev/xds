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
    // The machine names the field "rating" when it is given no name, and a field with a
    // name is submitted. An empty name keeps a rating without one out of its form.
    name: props.name ?? "",
    allowHalf: half,
    readOnly: props.readOnly,
    disabled: props.disabled,
    dir: globalThis.document?.documentElement.dir === "rtl" ? "rtl" : "ltr",
    value: isControlled(supplied, "value") ? ratingValue(props.value, max, half) : undefined,
    defaultValue: ratingValue(props.defaultValue, max, half),
    translations: { ratingValueText: (index) => `${index} / ${max}` },
  };
}

/**
 * A star's place in the tab order. Zag takes a star for a span, which is out of the order
 * unless it has a tabindex, and gives the stars of a read-only rating none; a button is in it
 * without one. A rating is one stop, on its checked star, and a disabled rating's stars are
 * disabled buttons, which have no stop.
 */
export function ratingTabIndex(star: { checked: boolean }): number {
  return star.checked ? 0 : -1;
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
