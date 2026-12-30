import { focusWithoutRing } from "./focus.ts";
import type { ComponentLabels } from "./labels.ts";

/**
 * Slider's props in every framework, short of `onChange`, `onValuesChange` and what tells of the end
 * of each.
 */
export type SliderBaseProps = {
  /** Shown above the track, and names the slider for assistive technology. */
  label: string;
  /** Leave it out for a slider that keeps its own value, from `defaultValue`. */
  value?: number;
  /** The first value of a slider that keeps its own, without `value`. Defaults to `min`. */
  defaultValue?: number;
  /** Enables two-thumb range selection with `values` in place of `value`. */
  range?: boolean;
  /** Lower and upper bounds of a slider with `range`. */
  values?: readonly [number, number];
  /** Initial bounds of an uncontrolled slider with `range`. Defaults to `[min, max]`. */
  defaultValues?: readonly [number, number];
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

/**
 * Tells an app that the person is done with a change: `end`, for Zag's `onValueChangeEnd`, gives it
 * the value of the last `change`. Zag's own is the value the slider has, which is the one before
 * where the app has not given the new one yet.
 */
export function createSliderEnd<Value>(): {
  change: (value: Value) => void;
  end: (tell: ((value: Value) => void) | undefined) => void;
} {
  let last: { value: Value } | undefined;
  return {
    change(value) {
      last = { value };
    },
    end(tell) {
      const changed = last;
      last = undefined;
      if (changed) tell?.(changed.value);
    },
  };
}

/** Clamps and orders a two-thumb slider's bounds within `[min, max]`. */
export function normalizeSliderRange(
  values: readonly [number, number] | undefined,
  min: number,
  max: number,
): [number, number] {
  const high = Math.max(min, max);
  const a = Math.min(high, Math.max(min, values?.[0] ?? min));
  const b = Math.min(high, Math.max(min, values?.[1] ?? high));
  return a <= b ? [a, b] : [b, a];
}

/** The displayed bounds of a range slider, formatted in the chosen or reader's locale. */
export function sliderRangeValueText(values: readonly [number, number], locale?: string): string {
  return `${sliderValueText(values[0], locale)} – ${sliderValueText(values[1], locale)}`;
}

/** Accessible name of each thumb in a range slider, built from the label and `Labels`. */
export function sliderThumbLabel(
  label: string,
  index: 0 | 1,
  labels: Pick<ComponentLabels, "start" | "end">,
): string {
  return `${label}, ${index === 0 ? labels.start : labels.end}`;
}

const NUMBER_FORMATTERS = new Map<string, Intl.NumberFormat>();

function numberFormatter(tag: string): Intl.NumberFormat {
  let formatter = NUMBER_FORMATTERS.get(tag);
  if (!formatter) {
    if (NUMBER_FORMATTERS.size >= 32) {
      const oldest = NUMBER_FORMATTERS.keys().next().value;
      if (oldest !== undefined) NUMBER_FORMATTERS.delete(oldest);
    }
    formatter = new Intl.NumberFormat(tag);
    NUMBER_FORMATTERS.set(tag, formatter);
  }
  return formatter;
}

/** The value as it is shown beside the label and read out: a number in the chosen or reader's locale. */
export function sliderValueText(value: number, locale?: string): string {
  // Outside the browser (SSR), fall back to en-US unless an explicit locale is given so server and
  // client can align deterministically.
  const tag = locale ?? (typeof navigator === "undefined" ? "en-US" : navigator.language);
  return numberFormatter(tag).format(value);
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

/**
 * Picks which thumb of a range slider Zag will focus on track press and focuses it ahead of
 * Zag's handler so a pointer press shows no keyboard focus ring. Uses thumb centers and breaks
 * exact overlap ties toward the upper thumb when pressing to the right of both thumbs.
 */
export function focusRangeThumbOnPress(
  event: { button: number; clientX?: number },
  thumb0: HTMLElement | null | undefined,
  thumb1: HTMLElement | null | undefined,
): void {
  if (event.button !== 0 || !thumb0 || !thumb1 || event.clientX === undefined) return;
  const r0 = thumb0.getBoundingClientRect();
  const r1 = thumb1.getBoundingClientRect();
  const c0 = r0.left + r0.width / 2;
  const c1 = r1.left + r1.width / 2;
  const d0 = Math.abs(event.clientX - c0);
  const d1 = Math.abs(event.clientX - c1);
  const target = d0 === d1 ? (event.clientX > c0 ? thumb1 : thumb0) : d0 < d1 ? thumb0 : thumb1;
  focusWithoutRing(target);
}

/** Syncs hidden form inputs under a slider root to its current value(s). */
export function syncSliderInputs(
  element: Element | null | undefined,
  values: readonly number[],
): void {
  if (!element) return;
  const inputs = element.querySelectorAll<HTMLInputElement>('input[type="hidden"]');
  inputs.forEach((input, index) => {
    const next = String(values[index] ?? "");
    if (input.value !== next) input.value = next;
  });
}

/**
 * Coordinates native form reset with `@zag-js/slider`'s `trackFormControl` listener: suppresses
 * Zag's synchronous `onValueChange` during the `reset` event (which otherwise fires with the
 * mount-time value even when controlled), then restores hidden inputs or resets uncontrolled state.
 */
export function onSliderFormReset(
  element: Element | null | undefined,
  options: {
    controlled: () => boolean;
    onResetting: (resetting: boolean) => void;
    reset: () => void;
    sync: () => void;
  },
): () => void {
  const form = element?.closest("form");
  if (!form) return () => {};
  const doc = form.ownerDocument;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const capture = (event: Event) => {
    if (event.target === form) options.onResetting(true);
  };
  const bubble = (event: Event) => {
    const prevented = event.defaultPrevented;
    timer = setTimeout(() => {
      options.onResetting(false);
      if (prevented) return;
      if (options.controlled()) {
        options.sync();
      } else {
        options.reset();
        queueMicrotask(() => options.sync());
      }
    });
  };
  doc.addEventListener("reset", capture, true);
  form.addEventListener("reset", bubble);
  return () => {
    doc.removeEventListener("reset", capture, true);
    form.removeEventListener("reset", bubble);
    clearTimeout(timer);
    options.onResetting(false);
  };
}
