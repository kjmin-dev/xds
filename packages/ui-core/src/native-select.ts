export type NativeSelectSize = "sm" | "md" | "lg";

export type NativeSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type NativeSelectBaseProps = {
  label: string;
  options: readonly NativeSelectOption[];
  value?: string;
  placeholder?: string;
  size?: NativeSelectSize;
  /** The name the choice is submitted under with a form. */
  name?: string;
  disabled?: boolean;
  error?: string;
};

export const NATIVE_SELECT_PARTS = {
  root: "acme-native-select",
  label: "acme-native-select__label",
  control: "acme-native-select__control",
  select: "acme-native-select__select",
  chevron: "acme-native-select__chevron",
  error: "acme-native-select__error",
} as const;

/**
 * What a select shows before anything is chosen in it: its placeholder, or the option the browser
 * would show, the first that can be chosen.
 */
export function nativeSelectDefault(
  options: readonly NativeSelectOption[],
  placeholder: string | undefined,
): string {
  if (placeholder) return "";
  return (options.find((option) => !option.disabled) ?? options[0])?.value ?? "";
}
