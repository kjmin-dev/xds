import { focusWithoutRing } from "./focus.ts";

/** Slider's props in every framework, short of `onChange`. */
export type SliderBaseProps = {
  /** Shown above the track, and names the slider for assistive technology. */
  label: string;
  /** Leave it out for a slider that keeps its own value, from `defaultValue`. */
  value?: number;
  /** The first value of a slider that keeps its own, without `value`. Defaults to `min`. */
  defaultValue?: number;
  /** Defaults to 0. */
  min?: number;
  /** Defaults to 100. */
  max?: number;
  /** The values snap to multiples of it from `min`. Defaults to 1. */
  step?: number;
  disabled?: boolean;
  /** Shows the current value at the end of the label's line. */
  showValue?: boolean;
  /** The name the value is submitted under with a form. */
  name?: string;
  /** Formats the displayed value in a fixed locale (useful for SSR). */
  locale?: string;
};

/** The value as it is shown beside the label and read out: a number in the chosen or reader's locale. */
export function sliderValueText(value: number, locale?: string): string {
  // Outside the browser (SSR), fall back to en-US unless an explicit locale is given so server and
  // client can align deterministically.
  const tag = locale ?? (typeof navigator === "undefined" ? "en-US" : navigator.language);
  return new Intl.NumberFormat(tag).format(value);
}

/**
 * How far Page Up, Page Down and a shifted arrow key move the thumb: a tenth of the range,
 * rounded to a whole number of steps and never less than one.
 */
export function sliderPageSize(options: { min: number; max: number; step: number }): number {
  const { min, max, step } = options;
  const steps = Math.max(Math.round((max - min) / 10 / step), 1);
  // Rounded to the step's decimals, so that 3 steps of 0.1 are 0.3.
  const decimals = String(step).split(".")[1]?.length ?? 0;
  return Number((steps * step).toFixed(decimals));
}

/**
 * Where Up or Down moves the thumb of a horizontal slider, as they move a native range input:
 * a step, or `pageSize` with Shift, within the range. Undefined for any other key. Zag's
 * horizontal slider leaves the two keys to the page.
 */
export function sliderArrowValue(
  event: { key: string; shiftKey: boolean },
  options: { value: number; min: number; max: number; step: number; pageSize: number },
): number | undefined {
  const direction = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
  if (direction === 0) return undefined;
  const { value, min, max, step, pageSize } = options;
  const delta = event.shiftKey ? pageSize : step;
  const decimals = Math.max(
    String(step).split(".")[1]?.length ?? 0,
    String(delta).split(".")[1]?.length ?? 0,
  );
  const next = Number((value + direction * delta).toFixed(decimals));
  return Math.min(max, Math.max(min, next));
}

/**
 * For a press on a slider's track or thumb, ahead of Zag's handler. Zag keeps the press from
 * focusing anything, then focuses the thumb from a script; focused here first, the thumb shows
 * no keyboard ring.
 */
export function focusThumbOnPress(
  event: { button: number },
  thumb: HTMLElement | null | undefined,
): void {
  if (event.button === 0) focusWithoutRing(thumb);
}
