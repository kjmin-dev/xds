import { blackHex, normalizeHex } from "@acme/tokens";
import * as picker from "@zag-js/color-picker";
import { isControlled } from "./root.ts";

export type ColorPickerBaseProps = {
  label: string;
  value?: string;
  defaultValue?: string;
  swatches?: readonly string[];
  description?: string;
  error?: string;
  disabled?: boolean;
  name?: string;
};
export function colorPickerOptions(
  props: ColorPickerBaseProps,
  draft: picker.Color | undefined,
  supplied: object = props,
): Omit<picker.Props, "id"> {
  const color = (input: string | undefined) => picker.parse(normalizeHex(input) ?? blackHex);
  const hex = normalizeHex(props.value) ?? blackHex;
  // Hex has no hue at zero saturation. Retain the editing coordinates when the owner
  // accepts their sRGB value, including hue adjustments on gray or black.
  const value = draft && pickerHex(draft) === hex ? draft : color(hex);
  return {
    value: isControlled(supplied, "value") ? value : undefined,
    defaultValue: color(props.defaultValue),
    format: "hsba",
    disabled: props.disabled,
    invalid: Boolean(props.error),
    closeOnSelect: false,
    dir: globalThis.document?.documentElement.dir === "rtl" ? "rtl" : "ltr",
  };
}
export function pickerHex(value: picker.Color): string {
  return value.toString("hex").toUpperCase();
}
export function pickerSwatches(values: readonly string[] | undefined): string[] {
  return [...new Set(values?.map(normalizeHex).filter((s): s is string => s !== undefined))];
}
/** Commit only complete sRGB colors. Blurring an incomplete draft restores the active color. */
export function commitHex(
  input: HTMLInputElement,
  current: string,
  change: (value: string) => void,
  commit: ((value: string) => void) | undefined,
) {
  const hex = normalizeHex(input.value);
  input.value = hex ?? current;
  if (!hex || hex === current) return;
  change(hex);
  commit?.(hex);
}
