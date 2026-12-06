import type { IconGlyph } from "@acme/tokens";
import type { ControlSize } from "./button.ts";

export type ToggleGroupOption<Value extends string = string> = {
  value: Value;
  /** Visible label, and accessible name when `iconOnly` is true. */
  label: string;
  /** Optional icon drawn before the label, or alone when `iconOnly` is true. */
  icon?: IconGlyph;
  /** Draws only `icon` while keeping `label` as the button's accessible name. */
  iconOnly?: boolean;
  disabled?: boolean;
};

/** ToggleGroup's props in every framework, short of `onValuesChange`. */
export type ToggleGroupBaseProps<Value extends string = string> = {
  /** Names the toggle group for assistive technology. */
  label: string;
  options: readonly ToggleGroupOption<Value>[];
  /** Selected values. Leave out for an uncontrolled group initialized from `defaultValues`. */
  values?: readonly Value[];
  /** Initial selection of an uncontrolled group, restored on form reset. */
  defaultValues?: readonly Value[];
  /** Allows more than one item to be pressed at once. Defaults to false (at most one). */
  multiple?: boolean;
  /** Control height (`sm`, `md`, `lg`). Takes `Defaults` when unset. */
  size?: ControlSize;
  disabled?: boolean;
  /** HTML form name for repeated hidden inputs, one per pressed item. */
  name?: string;
};

export const TOGGLE_GROUP_PARTS = {
  item: "acme-toggle-group__item",
  icon: "acme-toggle-group__icon",
  label: "acme-toggle-group__label",
} as const;

/** Normalizes active values to `options` order, filtering unknown values and respecting `multiple`. */
export function toggleGroupValues<Value extends string>(
  options: readonly ToggleGroupOption<Value>[],
  values: readonly Value[] | undefined,
  multiple = false,
): Value[] {
  if (!values || values.length === 0) return [];
  const active = new Set(values);
  const ordered = options.map((option) => option.value).filter((value) => active.has(value));
  return multiple ? ordered : ordered.slice(0, 1);
}

/** Computes the next selection in options order after pressing `value`. */
export function toggleGroupNextValues<Value extends string>(
  options: readonly ToggleGroupOption<Value>[],
  current: readonly Value[],
  value: Value,
  multiple = false,
): Value[] {
  const pressed = current.includes(value);
  const next = multiple
    ? pressed
      ? current.filter((item) => item !== value)
      : [...current, value]
    : pressed
      ? []
      : [value];
  return toggleGroupValues(options, next, multiple);
}

/** Picks the single roving tab stop for the toggle group, skipping disabled items. */
export function toggleGroupTabStop<Value extends string>(
  options: readonly ToggleGroupOption<Value>[],
  active: readonly Value[],
  focused: Value | undefined,
  disabled = false,
): Value | undefined {
  if (disabled) return undefined;
  const enabled = new Set(
    options.filter((option) => !option.disabled).map((option) => option.value),
  );
  if (focused !== undefined && enabled.has(focused)) return focused;
  const activeStop = active.find((value) => enabled.has(value));
  if (activeStop !== undefined) return activeStop;
  return options.find((option) => !option.disabled)?.value;
}
