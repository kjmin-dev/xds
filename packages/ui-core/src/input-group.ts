/** InputGroup's props in every framework, short of `children`. */
export type InputGroupBaseProps = {
  /** Leading text addon attached inside the shared frame (e.g. `"https://"` or `"$"`). */
  startAddon?: string;
  /** Trailing text addon attached inside the shared frame (e.g. `".com"` or `"USD"`). */
  endAddon?: string;
  disabled?: boolean;
  invalid?: boolean;
};

export function inputGroupClass(options: {
  disabled?: boolean | undefined;
  invalid?: boolean | undefined;
}): string {
  return `acme-input-group${options.disabled ? " acme-input-group--disabled" : ""}${options.invalid ? " acme-input-group--invalid" : ""}`;
}

export const INPUT_GROUP_PARTS = {
  addon: "acme-input-group__addon",
  addonStart: "acme-input-group__addon acme-input-group__addon--start",
  addonEnd: "acme-input-group__addon acme-input-group__addon--end",
  control: "acme-input-group__control",
} as const;
