import type { IconName } from "@acme/tokens";
import type * as toggleGroup from "@zag-js/toggle-group";
import type { ControlSize } from "./button.ts";

export type ToggleGroupOption<Value extends string = string> = {
  value: Value;
  /** Visible label, and accessible name when `iconOnly` is true. */
  label: string;
  /** Optional icon drawn before the label, or alone when `iconOnly` is true. */
  icon?: IconName;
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

/** Machine props shared across web frameworks for `@zag-js/toggle-group`. */
export function toggleGroupMachineProps<Value extends string>(
  props: {
    multiple?: boolean;
    disabled?: boolean;
    dir?: "ltr" | "rtl";
  },
  current: readonly Value[],
): Omit<toggleGroup.Props, "id" | "onValueChange"> {
  return {
    value: [...current],
    multiple: props.multiple ?? false,
    deselectable: true,
    disabled: props.disabled ?? false,
    rovingFocus: true,
    loopFocus: true,
    orientation: "horizontal",
    dir: props.dir,
  };
}
