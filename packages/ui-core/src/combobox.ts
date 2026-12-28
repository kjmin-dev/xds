import type { ComponentLabels } from "./labels.ts";
import { listedOptions, type SelectOption } from "./select.ts";

/** Combobox's props in every framework, short of `onChange` and `onValuesChange`. */
export type ComboboxBaseProps<Value extends string = string> = {
  /** Always visible, like a TextField's. */
  label: string;
  /** The options to choose from, which what the person types narrows down. */
  options: readonly SelectOption<Value>[];
  /**
   * The chosen option, `undefined` while nothing is chosen. Leave it out for a combobox that
   * keeps its own choice, from `defaultValue`: it is controlled whenever `value` is given, even
   * as `undefined`.
   */
  value?: Value | undefined;
  /** The first choice of a combobox that keeps its own, without `value`. */
  defaultValue?: Value | undefined;
  /**
   * Lets the person choose any number of options shown as removable tags, with `values` in place
   * of `value`. Choosing an option toggles it, clears the search query, and keeps the list open.
   */
  multiple?: boolean;
  /** The chosen options of a combobox with `multiple`. */
  values?: readonly Value[] | undefined;
  /** Initial selection of an uncontrolled combobox with `multiple`. */
  defaultValues?: readonly Value[] | undefined;
  /** Shown in the field while it is empty. */
  placeholder?: string;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the choice changes. */
  error?: string | undefined;
  /** The name the choice is submitted under with a form. */
  name?: string;
  disabled?: boolean;
  /**
   * Said in the list when no option matches what was typed, in place of `noMatches` from the
   * closest Labels.
   */
  emptyLabel?: string;
  /**
   * Shows a control in the field that takes the choice away, while there is one. It calls
   * `onClear`; a field that the app keeps shows what the app then gives it.
   */
  clearable?: boolean;
  /**
   * False shows the options as they are given, whatever is typed: for an app that searches by
   * itself, such as on a server, as `onQueryChange` tells it what is typed.
   */
  filter?: boolean;
  /**
   * While the app gets the options: an empty list says so, in place of saying that nothing
   * matches. Options that are already listed stay until others come.
   */
  loading?: boolean;
};

export const COMBOBOX_PARTS = {
  label: "acme-combobox__label",
  control: "acme-combobox__control",
  tags: "acme-combobox__tags",
  tag: "acme-combobox__tag",
  tagLabel: "acme-combobox__tag-label",
  tagRemove: "acme-combobox__tag-remove",
  input: "acme-combobox__input",
  icon: "acme-combobox__icon",
  clear: "acme-combobox__clear",
  footer: "acme-combobox__footer",
  description: "acme-combobox__description",
  error: "acme-combobox__error",
  positioner: "acme-combobox__positioner",
  content: "acme-combobox__content",
  list: "acme-combobox__list",
  group: "acme-combobox__group",
  groupLabel: "acme-combobox__group-label",
  item: "acme-combobox__item",
  itemWords: "acme-combobox__item-words",
  itemLabel: "acme-combobox__item-label",
  itemDescription: "acme-combobox__item-description",
  empty: "acme-combobox__empty",
} as const;

/** Selected values ordered to follow `options`, deduplicated and filtered to known values. */
export function comboboxOrderedValues<Value extends string>(
  options: readonly SelectOption<Value>[],
  values: readonly Value[],
): Value[] {
  const chosen = new Set(values);
  return options.map((option) => option.value).filter((value) => chosen.has(value));
}

/** Selected options in `options` order, used to render removable tags for `multiple`. */
export function comboboxSelectedOptions<Value extends string>(
  options: readonly SelectOption<Value>[],
  values: readonly Value[],
): SelectOption<Value>[] {
  const chosen = new Set(values);
  return options.filter((option) => chosen.has(option.value));
}

/**
 * The options among which the chosen ones are found and put in order. With `filter` they are
 * `options`. Without it, the app lists only what answers a search, so the chosen ones come
 * first, in the order they were chosen: one that is no longer listed keeps its name and its
 * place. `known` holds what the chosen options were; one that was never listed is named by its
 * value.
 */
export function comboboxKnownOptions<Value extends string>(
  options: readonly SelectOption<Value>[],
  values: readonly Value[],
  known: Map<string, SelectOption<Value>>,
  filter: boolean,
): readonly SelectOption<Value>[] {
  if (filter) return options;
  const listed = new Map(options.map((option) => [option.value, option]));
  return values.map((value) => {
    const option = listed.get(value) ?? known.get(value) ?? { value, label: value };
    if (listed.has(value)) known.set(value, option);
    return option;
  });
}

/**
 * Puts the chosen option's label back into a closed field that lost it: Zag reads it from the
 * options listed now, which an app that searches by itself may have replaced since.
 */
export function keepChosenLabel(
  api: {
    open: boolean;
    inputValue: string;
    setInputValue(value: string, reason: "script"): void;
  },
  label: string,
): void {
  if (!api.open && api.inputValue === "" && label !== "") api.setInputValue(label, "script");
}

/** Accessible label for a removable tag button inside a multi-select combobox. */
export function comboboxRemoveTagLabel(
  labels: Pick<ComponentLabels, "removeItem">,
  optionLabel: string,
): string {
  return labels.removeItem.replaceAll("{name}", optionLabel);
}

/** Whether a keydown event on an empty multi-select combobox input should remove the last tag. */
export function shouldRemoveLastComboboxTag(event: {
  key: string;
  isComposing?: boolean;
  nativeEvent?: { isComposing?: boolean };
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}): boolean {
  if (event.key !== "Backspace") return false;
  if (event.isComposing || event.nativeEvent?.isComposing) return false;
  if (event.altKey || event.ctrlKey || event.metaKey) return false;
  return true;
}

/** Syncs a combobox's visible `<input>` text after native form reset on controlled fields. */
export function syncComboboxInput(element: Element | null | undefined, label: string): void {
  const input = element?.querySelector<HTMLInputElement>("input.acme-combobox__input");
  if (input && input.value !== label) input.value = label;
}

/**
 * Text as a combobox compares it: in lower case, without accents and with runs of white space
 * as one, so that "sao paulo" finds "São Paulo".
 */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The options whose label holds what was typed, in their own order, those whose label starts
 * with it first. With nothing typed, every option.
 */
export function matchOptions<Option extends { label: string }>(
  options: readonly Option[],
  query: string,
): Option[] {
  const wanted = foldText(query);
  if (wanted === "") return [...options];
  const starting: Option[] = [];
  const holding: Option[] = [];
  for (const option of options) {
    const label = foldText(option.label);
    if (label.startsWith(wanted)) starting.push(option);
    else if (label.includes(wanted)) holding.push(option);
  }
  return [...starting, ...holding];
}

/** Tells an app what is typed, once each time it changes: `tell(query, onQueryChange)`. */
export function createQueryTeller(): (
  query: string,
  onQueryChange: ((query: string) => void) | undefined,
) => void {
  let told = "";
  return (query, onQueryChange) => {
    if (query === told) return;
    told = query;
    onQueryChange?.(query);
  };
}

/** What a combobox lists for what was typed: the options that match, or all with `filter` off. */
export function comboboxOptions<Option extends { label: string; group?: string | undefined }>(
  options: readonly Option[],
  query: string,
  filter: boolean,
): readonly Option[] {
  return listedOptions(filter ? matchOptions(options, query) : options);
}

/**
 * Zag schedules `highlightFirstSelectedItem` on an animation frame when the field is clicked;
 * if the user types before that frame fires, the stale frame can overwrite the highlight with
 * the previously chosen option even though it is no longer in `shown`, causing Enter to close
 * without selecting. Keeps the highlight on a visible match (or clears it when nothing matches).
 */
export function keepMatchedHighlight<Value extends string>(
  api: {
    open: boolean;
    highlightedValue: string | null;
    setHighlightedValue(value: string | null): void;
  },
  shown: readonly SelectOption<Value>[],
): void {
  if (!api.open || api.highlightedValue === null) return;
  if (shown.some((option) => option.value === api.highlightedValue)) return;
  api.setHighlightedValue(shown.find((option) => !option.disabled)?.value ?? null);
}
