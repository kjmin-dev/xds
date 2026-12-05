// What a Combobox offers for what was typed: the same as the web's (`matchOptions` in
// packages/ui-core), which this package does not depend on.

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
