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
