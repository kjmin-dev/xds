import type { SelectOption } from "./select.ts";

/** Combobox's props in every framework, short of `onChange`. */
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
};

export const COMBOBOX_PARTS = {
  label: "acme-combobox__label",
  control: "acme-combobox__control",
  input: "acme-combobox__input",
  icon: "acme-combobox__icon",
  footer: "acme-combobox__footer",
  description: "acme-combobox__description",
  error: "acme-combobox__error",
  positioner: "acme-combobox__positioner",
  content: "acme-combobox__content",
  list: "acme-combobox__list",
  item: "acme-combobox__item",
  itemWords: "acme-combobox__item-words",
  itemLabel: "acme-combobox__item-label",
  itemDescription: "acme-combobox__item-description",
  empty: "acme-combobox__empty",
} as const;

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
  api.setHighlightedValue(shown[0]?.value ?? null);
}
