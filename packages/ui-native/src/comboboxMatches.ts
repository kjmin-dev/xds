// What a Combobox offers for what was typed: the same as the web's (`matchOptions` in
// packages/ui-core), which this package does not depend on.

import { foldText } from "./foldText.ts";
import { CREATE_VALUE } from "./optionRows.ts";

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
 * What a Combobox with `onCreate` lists: `listed`, and after them a row that creates an option
 * named as what was typed, without the spaces around it, where none has that name as the search
 * compares them. `chosen` are options that are chosen and may not be listed. `label` is
 * `createOption` of Labels.
 */
export function withCreateOption<Option extends { value: string; label: string }>(
  listed: readonly Option[],
  chosen: readonly { label: string }[],
  query: string,
  label: string,
): readonly Option[] {
  const wanted = foldText(query);
  const named = (option: { label: string }) => foldText(option.label) === wanted;
  // The option that has the name is one that the search found, so the others need no look.
  if (wanted === "" || listed.some(named) || chosen.some(named)) return listed;
  const name = query.trim();
  const row = { value: CREATE_VALUE, label: label.replaceAll("{name}", () => name) };
  return [...listed, row as Option];
}

/** Selected options in `options` order, deduplicated. */
export function selectedOptions<Option extends { value: Value }, Value extends string>(
  options: readonly Option[],
  values: readonly Value[],
): Option[] {
  const chosen = new Set(values);
  return options.filter((option) => chosen.has(option.value));
}

/** Toggles `target` in `values`, returning values in `options` order. */
export function toggleOptionValues<Value extends string>(
  options: readonly { value: Value }[],
  values: readonly Value[],
  target: Value,
): Value[] {
  const next = new Set(values);
  if (next.has(target)) next.delete(target);
  else next.add(target);
  const seen = new Set<Value>();
  const ordered: Value[] = [];
  for (const option of options) {
    if (next.has(option.value) && !seen.has(option.value)) {
      seen.add(option.value);
      ordered.push(option.value);
    }
  }
  return ordered;
}

/** Removes `target` from `values`, returning remaining values in `options` order. */
export function removeOptionValue<Value extends string>(
  options: readonly { value: Value }[],
  values: readonly Value[],
  target: Value,
): Value[] {
  const next = new Set(values);
  next.delete(target);
  const seen = new Set<Value>();
  const ordered: Value[] = [];
  for (const option of options) {
    if (next.has(option.value) && !seen.has(option.value)) {
      seen.add(option.value);
      ordered.push(option.value);
    }
  }
  return ordered;
}

/** Formats the accessible label for removing an item using a template with `{name}`. */
export function removeItemLabel(template: string, name: string): string {
  return template.replaceAll("{name}", name);
}

/**
 * The chosen options where the app searches by itself, in the order they were chosen: it lists
 * only what answers a search, so one that is not listed now is what it was in `known`. One that
 * was never listed is named by its value.
 */
export function keptOptions<Value extends string, Option extends { value: Value; label: string }>(
  options: readonly Option[],
  values: readonly Value[],
  known: ReadonlyMap<Value, Option>,
): (Option | { value: Value; label: string })[] {
  const listed = new Map(options.map((option) => [option.value, option]));
  return [...new Set(values)].map(
    (value) => listed.get(value) ?? known.get(value) ?? { value, label: value },
  );
}

/** `known` with those of `options` that are chosen, or `known` itself where it names them all. */
export function rememberOptions<
  Value extends string,
  Option extends { value: Value; label: string },
>(
  known: ReadonlyMap<Value, Option>,
  options: readonly Option[],
  values: readonly Value[],
): ReadonlyMap<Value, Option> {
  const chosen = new Set(values);
  // The app may make its options anew each time it draws: the same label is nothing new.
  const added = options.filter(
    (option) => chosen.has(option.value) && known.get(option.value)?.label !== option.label,
  );
  return added.length === 0
    ? known
    : new Map([...known, ...added.map((option) => [option.value, option] as const)]);
}
