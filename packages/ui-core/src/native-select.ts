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
