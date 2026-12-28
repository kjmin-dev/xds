export type RadioOption<Value extends string = string> = {
  value: Value;
  label: string;
  /** A line of help under the label. */
  description?: string;
  /** Shown and not to be chosen; the arrow keys pass over it. */
  disabled?: boolean;
};

/** RadioGroup's props in every framework, short of `onChange`. */
export type RadioGroupBaseProps<Value extends string = string> = {
  /** The group's visible legend, which also names it for assistive technology. */
  label: string;
  options: readonly RadioOption<Value>[];
  /**
   * The chosen option, `undefined` while nothing is chosen. Leave it out for a group that keeps
   * its own choice, from `defaultValue`: the group is controlled whenever `value` is given, even
   * as `undefined`.
   */
  value?: Value | undefined;
  /** The first choice of a group that keeps its own, without `value`. */
  defaultValue?: Value | undefined;
  /** Disables the whole group. */
  disabled?: boolean;
  /** What is wrong and how to fix it, under the options. Clear it when the choice changes. */
  error?: string | undefined;
  /** The name the choice is submitted under with a form. */
  name?: string;
};
