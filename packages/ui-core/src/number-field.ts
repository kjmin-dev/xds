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
    "aria-valuenow": value ?? undefined,
    "aria-valuemin": props.min,
    "aria-valuemax": props.max,
  };
}
