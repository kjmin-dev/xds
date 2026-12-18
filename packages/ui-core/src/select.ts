import { onFormReset } from "./root.ts";

export type SelectOption<Value extends string = string> = {
  value: Value;
  label: string;
  /** A line of help under the label, in the list only. */
  description?: string;
};

/** Select's props in every framework, short of `onChange`. */
export type SelectBaseProps<Value extends string = string> = {
  /** Always visible, like a TextField's. */
  label: string;
  options: readonly SelectOption<Value>[];
  /**
   * The chosen option, `undefined` while nothing is chosen. Leave it out for a select that keeps
   * its own choice, from `defaultValue`: it is controlled whenever `value` is given, even as
   * `undefined`.
   */
  value?: Value | undefined;
  /** The first choice of a select that keeps its own, without `value`. */
  defaultValue?: Value | undefined;
  /** Shown in the field while nothing is chosen. */
  placeholder?: string;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the choice changes. */
  error?: string | undefined;
  /** The name the choice is submitted under with a form. */
  name?: string;
  disabled?: boolean;
  /**
   * Lets the person choose any number of options, with `values` in place of `value`. The list
   * stays open as options are chosen and unchosen, each chosen one marked with a check, and the
   * field shows their labels in the options' order.
   */
  multiple?: boolean;
  /**
   * The chosen options of a select with `multiple`. Leave it out for one that keeps its own
   * choice, from `defaultValues`.
   */
  values?: readonly Value[] | undefined;
  /** The first choice of a select with `multiple` that keeps its own, without `values`. */
  defaultValues?: readonly Value[] | undefined;
};

/**
 * What the field of a select with `multiple` shows: the chosen options' labels in the options'
 * order, joined by commas, or `undefined` while none is chosen, for the placeholder. In the
 * options' order, not the order they were chosen in, so the field reads the same however the
 * person got there.
 */
export function selectedLabels<Value extends string>(
  options: readonly SelectOption<Value>[],
  values: readonly Value[],
): string | undefined {
  const chosen = options.filter((option) => values.includes(option.value));
  return chosen.length === 0 ? undefined : chosen.map((option) => option.label).join(", ");
}

/** `values` in the options' order, which is the order a select with `multiple` reports. */
export function orderedValues<Value extends string>(
  options: readonly SelectOption<Value>[],
  values: readonly Value[],
): Value[] {
  return options.map((option) => option.value).filter((value) => values.includes(value));
}

/**
 * The options placed inside Select's hidden native `<select>` element.
 *
 * When a list is small (`!virtual`), every option stays mounted so browser autofill still works.
 * When virtualized (`>= VIRTUAL_ROWS_FROM`), mounting 10,000 hidden `<option>` DOM nodes defeats
 * virtualization; keeping only the active and default values preserves form submission and reset.
 */
export function hiddenSelectOptions<Value extends string>(
  options: readonly SelectOption<Value>[],
  virtual: boolean,
  selected: readonly Value[],
  defaults: readonly Value[],
): readonly SelectOption<Value>[] {
  if (!virtual) return options;
  const keep = new Set<Value>([...selected, ...defaults]);
  if (keep.size === 0) return [];
  return options.filter((option) => keep.has(option.value));
}

/**
 * The ids of the label and the help line of the option at `index`, under the Select's own id.
 * The option is named by its label alone, as the field shows it, and described by the help.
 */
export function selectOptionIds(id: string, index: number) {
  const label = `${id}-option-${index}`;
  return { label, description: `${label}-description` };
}

/**
 * Keeps what a Select submits equal to what it shows after its form is reset. The machine sets
 * its choice back when the reset event comes, and the form then puts the native select, which
 * is what it submits, back to the options that were chosen as the page was written: none, in a
 * library that does not write a default on its options, so a select reset to its default would
 * submit nothing, and one the app keeps would submit other than the app's choice. Once the form
 * has reset its fields, this chooses the options of `chosen` in `select` again, as the machine
 * does on a change. Returns what stops it.
 */
export function keepSubmittedAfterReset(
  select: HTMLSelectElement | null | undefined,
  chosen: () => readonly string[],
): () => void {
  return onFormReset(select, () => {
    if (!select) return;
    const values = chosen();
    if (values.length === 0 && !select.multiple) {
      select.selectedIndex = -1;
      return;
    }
    for (const option of select.options) option.selected = values.includes(option.value);
  });
}
