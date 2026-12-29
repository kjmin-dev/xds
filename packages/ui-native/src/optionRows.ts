// How Select and Combobox list their options: the same as the web's (`listedOptions` in
// packages/ui-core), which this package does not depend on.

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

/** The value of a Combobox's row that creates an option. No option of an app has it. */
export const CREATE_VALUE = "acme:create";

/** A row of the list: an option with its place among them, a group's name, or the gap over it. */
export type OptionRow<Option> =
  | { type: "option"; key: string; option: Option; index: number }
  | { type: "name"; key: string; name: string }
  | { type: "gap"; key: string };

/** The rows of `options`, which are in the order of `listedOptions`. */
export function optionRows<Option extends { value: string; group?: string | undefined }>(
  options: readonly Option[],
): OptionRow<Option>[] {
  const rows: OptionRow<Option>[] = [];
  let last: string | undefined;
  for (const [index, option] of options.entries()) {
    const { group, value } = option;
    if (index > 0 && group !== last) rows.push({ type: "gap", key: `gap:${index}` });
    if (group !== undefined && (index === 0 || group !== last)) {
      rows.push({ type: "name", key: `name:${group}`, name: group });
    }
    rows.push({ type: "option", key: `option:${value}`, option, index });
    last = group;
  }
  return rows;
}
