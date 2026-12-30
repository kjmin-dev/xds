import { space, typography } from "@acme/tokens";
import { onFormReset } from "./root.ts";
import {
  createRowScroller,
  pageRowValue,
  type RowScroller,
  LIST_ROW_HEIGHTS,
} from "./virtual-rows.ts";

export type SelectOption<Value extends string = string> = {
  value: Value;
  label: string;
  /** A line of help under the label, in the list only. */
  description?: string;
  /** Shown and not to be chosen; the keys pass over it. */
  disabled?: boolean;
  /**
   * The name of the group it is listed in. The options of a group are listed together under it,
   * the groups in the order they are first given, and those without one under no name.
   */
  group?: string;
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
  /**
   * Shows a control in the field that takes the choice away, while there is one. It calls
   * `onClear`; a field that the app keeps shows what the app then gives it.
   */
  clearable?: boolean;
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
  const picked = new Set(values);
  const chosen = options.filter((option) => picked.has(option.value));
  return chosen.length === 0 ? undefined : chosen.map((option) => option.label).join(", ");
}

/** `options` as they are listed: those of a group together, where the first of them stands. */
export function listedOptions<Option extends { group?: string | undefined }>(
  options: readonly Option[],
): readonly Option[] {
  if (!options.some((option) => option.group !== undefined)) return options;
  const groups = new Map<string | undefined, Option[]>();
  for (const option of options) {
    const group = groups.get(option.group);
    if (group) group.push(option);
    else groups.set(option.group, [option]);
  }
  return [...groups.values()].flat();
}

/**
 * A line of a list of options: the name of a group, or an option with its place among them all.
 * A list that draws only the rows in view (`isVirtual`) works out from the lines where each is.
 */
export type OptionLine<Option> =
  /** `index` is the place of the first option of the group. */
  | { readonly heading: string; readonly index: number }
  | {
      readonly option: Option;
      readonly index: number;
      /** Whether the row has a second line. */
      readonly description: string | undefined;
    };

type Listed = {
  group?: string | undefined;
  description?: string | undefined;
};

/** The lines of a list of `options`, which are in the order of `listedOptions`. */
export function optionLines<Option extends Listed>(
  options: readonly Option[],
): OptionLine<Option>[] {
  const lines: OptionLine<Option>[] = [];
  let group: string | undefined;
  for (const [index, option] of options.entries()) {
    if (option.group !== undefined && option.group !== group) {
      lines.push({ heading: option.group, index });
    }
    group = option.group;
    lines.push({ option, index, description: option.description });
  }
  return lines;
}

/** A run of the lines drawn, of one group. */
export type OptionSection<Option> = {
  key: string;
  label: string | undefined;
  /**
   * The place of the group's first option, which its name is known by, while the name is drawn. A
   * list that draws only the rows in view may have scrolled past it.
   */
  named: number | undefined;
  rows: { readonly option: Option; readonly index: number }[];
};

/**
 * The lines a list draws, group by group. An option that stands `apart` starts a section of its
 * own.
 */
export function optionSections<Option extends Listed>(
  drawn: readonly OptionLine<Option>[],
  apart: (option: Option) => boolean = () => false,
): OptionSection<Option>[] {
  const sections: OptionSection<Option>[] = [];
  for (const line of drawn) {
    const named = "heading" in line;
    const label = named ? line.heading : line.option.group;
    const key = !named && apart(line.option) ? "+" : label === undefined ? "" : `:${label}`;
    let last = sections.at(-1);
    if (!last || last.key !== key) {
      last = { key, label, named: undefined, rows: [] };
      sections.push(last);
    }
    if (named) last.named = line.index;
    else last.rows.push(line);
  }
  return sections;
}

/** The id of the name of the group whose first option is at `index`, under the field's own id. */
export function optionGroupId(id: string, index: number): string {
  return `${id}-group-${index}`;
}

/**
 * What names the element of a section: the name drawn in it, or the same words where the list has
 * scrolled past that.
 */
export function optionGroupProps(
  id: string,
  section: OptionSection<unknown>,
): { role: "group" | "presentation"; "aria-labelledby"?: string; "aria-label"?: string } {
  if (section.label === undefined) return { role: "presentation" };
  return section.named === undefined
    ? { role: "group", "aria-label": section.label }
    : { role: "group", "aria-labelledby": optionGroupId(id, section.named) };
}

/** The line of the option at `index`: every line before it is of an option or a group before it. */
function lineOf(lines: readonly OptionLine<unknown>[], index: number): number {
  if (index < 0) return -1;
  let low = Math.min(index, lines.length - 1);
  let high = lines.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if ((lines[middle]?.index ?? 0) <= index) low = middle;
    else high = middle - 1;
  }
  return low;
}

/**
 * Zag's `scrollToIndexFn` for a list that draws only the lines in view. The first option brings
 * the name over it too: nothing above it would, as the keys go around.
 */
export function revealOptionLine(
  scroller: RowScroller,
  lines: readonly OptionLine<unknown>[],
  details: { index: number; immediate?: boolean | undefined },
): void {
  scroller.reveal({
    index: details.index === 0 ? 0 : lineOf(lines, details.index),
    immediate: details.immediate,
  });
}

/** The name of a group, which a page key passes over as it does an option that is disabled. */
const NAME_ROW = { disabled: true };

/** `pageRowValue` for the lines of a list of options. */
export function pageLineValue(
  scroller: RowScroller,
  lines: readonly OptionLine<{ readonly value: string; readonly disabled?: boolean | undefined }>[],
  highlighted: string | null,
  direction: 1 | -1,
): string | undefined {
  const rows = lines.map((line) => ("option" in line ? line.option : NAME_ROW));
  return pageRowValue(scroller, rows, highlighted, direction);
}

/** The tokens' height of a group's name for a pointer, until one is measured. */
const NAME_HEIGHT = typography.footnote.lineHeight + 3 * space[1];

/** What follows the scrolling of a list of options that draws only the lines in view. */
export function createOptionScroller(): RowScroller {
  return createRowScroller({ heights: { ...LIST_ROW_HEIGHTS, heading: NAME_HEIGHT } });
}

/** `values` in the options' order, which is the order a select with `multiple` reports. */
export function orderedValues<Value extends string>(
  options: readonly SelectOption<Value>[],
  values: readonly Value[],
): Value[] {
  const chosen = new Set(values);
  return options.map((option) => option.value).filter((value) => chosen.has(value));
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
