import { blackHex, normalizeHex } from "@acme/tokens";
import * as picker from "@zag-js/color-picker";
import { isCompositionKey } from "./composition.ts";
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
/** What a picker tells its owner: each color it asks for, and the one an edit ends on. */
export type ColorPickerEmit = {
  change(value: picker.Color, hex: string): void;
  commit(hex: string): void;
};
/**
 * The edits of one picker: which color an edit ends on, and the text of its hex field.
 *
 * Zag reports the end of an edit with the color the machine holds. A controlled picker still
 * holds the owner's previous color in the step that asked for a new one, so the end reports the
 * color that was asked for instead.
 *
 * The hex field is the picker's own and not one of Zag's channel inputs, which end an edit on
 * every blur, changed or not. It shows the picker's color until the user types. Enter, a blur
 * and closing the picker end the typing: a complete color other than the current one is asked
 * for and then committed, once, and anything else goes back to the current color. Escape drops
 * what was typed.
 */
export function colorPickerEdits() {
  let current = blackHex;
  let input: HTMLInputElement | undefined;
  let setValue: ((hex: string) => void) | undefined;
  let typing = false;
  let asked: picker.Color | undefined;
  let typed: string | undefined;
  const restore = () => {
    typing = false;
    if (input) input.value = current;
  };
  const finish = () => {
    if (!typing || !input) return;
    const hex = normalizeHex(input.value);
    if (!hex || hex === current || !setValue) return restore();
    // The text stays as typed until `show` gives the owner's answer: a controlled picker
    // may not take the color.
    typing = false;
    typed = hex;
    setValue(hex);
    // The machine reports the change in this step or, in React, in a microtask queued before
    // this one. Without a report the color was already the machine's.
    queueMicrotask(() => {
      if (typed !== hex) return;
      typed = undefined;
      restore();
    });
  };
  return {
    /** The machine's callbacks. */
    events(
      emit: ColorPickerEmit,
    ): Pick<picker.Props, "onValueChange" | "onValueChangeEnd" | "onOpenChange"> {
      return {
        onValueChange(details) {
          const hex = pickerHex(details.value);
          emit.change(details.value, hex);
          if (typed !== hex) {
            asked = details.value;
            return;
          }
          typed = undefined;
          asked = undefined;
          emit.commit(hex);
        },
        onValueChangeEnd(details) {
          const value = asked ?? details.value;
          asked = undefined;
          emit.commit(pickerHex(value));
        },
        onOpenChange(details) {
          if (details.open) return;
          if (details.reason === "escape-key") restore();
          else finish();
        },
      };
    },
    /**
     * The picker's color, each time it changes and after each color the picker asked for:
     * the owner of a controlled picker may leave the color as it was.
     */
    show(hex: string) {
      current = hex;
      if (!typing) restore();
    },
    /** Follows the hex field while it is on the page. Returns what stops it. */
    field(element: HTMLInputElement, set: (hex: string) => void): () => void {
      input = element;
      setValue = set;
      if (!typing) restore();
      const select = () => element.select();
      const type = () => {
        typing = true;
      };
      const key = (event: KeyboardEvent) => {
        if (event.key !== "Enter" || isCompositionKey(event)) return;
        event.preventDefault();
        finish();
      };
      element.addEventListener("focus", select);
      element.addEventListener("input", type);
      element.addEventListener("blur", finish);
      element.addEventListener("keydown", key);
      return () => {
        element.removeEventListener("focus", select);
        element.removeEventListener("input", type);
        element.removeEventListener("blur", finish);
        element.removeEventListener("keydown", key);
        if (input === element) input = undefined;
      };
    },
  };
}
