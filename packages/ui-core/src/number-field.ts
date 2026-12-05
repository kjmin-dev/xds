import type * as numberInput from "@zag-js/number-input";
import type { ComponentLabels } from "./labels.ts";

export type NumberFieldBaseProps = {
  label: string;
  value?: number | null;
  defaultValue?: number | null;
  min?: number;
  max?: number;
  step?: number;
  locale?: string;
  description?: string;
  error?: string;
  disabled?: boolean;
  name?: string;
  incrementLabel?: string;
  decrementLabel?: string;
};

/** Formatting and stepping stay inside the machine so incomplete input is never rounded away. */
export function numberFieldMachineProps(
  props: NumberFieldBaseProps,
  labels: ComponentLabels,
): Omit<numberInput.Props, "id"> {
  const step = props.step ?? 1;
  for (const value of [props.value, props.defaultValue]) {
    if (value != null && !Number.isFinite(value))
      throw new RangeError("NumberField value must be finite or empty");
  }
  if (!Number.isFinite(step) || step <= 0)
    throw new RangeError("NumberField step must be positive and finite");
  if (props.min !== undefined && !Number.isFinite(props.min))
    throw new RangeError("NumberField min must be finite");
  if (props.max !== undefined && !Number.isFinite(props.max))
    throw new RangeError("NumberField max must be finite");
  if ((props.min ?? -Infinity) > (props.max ?? Infinity))
    throw new RangeError("NumberField min must not exceed max");
  return {
    min: props.min,
    max: props.max,
    step,
    largeStep: step * 10,
    smallStep: step,
    locale: props.locale ?? "en-US",
    name: props.name,
    disabled: props.disabled,
    invalid: props.error !== undefined,
    allowMouseWheel: false,
    allowOutOfRange: false,
    spinOnPress: true,
    translations: {
      incrementLabel: props.incrementLabel ?? labels.increment,
      decrementLabel: props.decrementLabel ?? labels.decrement,
    },
  };
}

/** Zag 2 supplies an editable textbox; xds exposes the spinbutton value contract explicitly. */
export function numberFieldAria(value: number | null, props: NumberFieldBaseProps) {
  return {
    role: "spinbutton" as const,
    "aria-roledescription": undefined,
    "aria-valuenow": value ?? undefined,
    "aria-valuemin": props.min,
    "aria-valuemax": props.max,
  };
}

/** Restores the visible and hidden inputs of a NumberField to the machine's current value. */
export function syncNumberFieldInputs(
  element: Element | null | undefined,
  value: number | null,
  formattedValue: string,
): void {
  if (!element) return;
  const input = element.querySelector<HTMLInputElement>('input[data-part="input"]');
  if (input && input.value !== formattedValue) input.value = formattedValue;
  const hidden = element.querySelector<HTMLInputElement>('input[type="number"]');
  const hiddenValue = value == null ? "" : String(value);
  if (hidden && hidden.value !== hiddenValue) hidden.value = hiddenValue;
}

/**
 * Coordinates native form reset with Zag's `trackFormControl` listener: suppresses Zag's
 * synchronous `onValueChange` during the `reset` event (which fires with the mount value even
 * when controlled), then restores DOM inputs for controlled fields or resets uncontrolled state.
 */
export function onNumberFieldFormReset(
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
  // Capture on the document so this always runs before Zag's target-phase listener on `form`.
  const capture = (event: Event) => {
    if (event.target === form) options.onResetting(true);
  };
  const bubble = (event: Event) => {
    const prevented = event.defaultPrevented;
    // Clear in a macrotask: browsers flush microtasks between individual DOM listeners.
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
