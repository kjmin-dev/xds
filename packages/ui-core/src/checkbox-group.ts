export type CheckboxOption<Value extends string = string> = {
  value: Value;
  label: string;
  description?: string;
  disabled?: boolean;
};

/** A set of choices submitted together; an empty array means no choices. */
export type CheckboxGroupBaseProps<Value extends string = string> = {
  label: string;
  options: readonly CheckboxOption<Value>[];
  values?: readonly Value[] | undefined;
  defaultValues?: readonly Value[] | undefined;
  description?: string;
  error?: string;
  disabled?: boolean;
  name?: string;
};

/** Stable option order keeps submissions independent of the order of interaction. */
export function checkboxGroupValues<Value extends string>(
  options: readonly CheckboxOption<Value>[],
  values: readonly Value[],
  value: Value,
  checked: boolean,
): Value[] {
  const chosen = new Set(values);
  if (checked) chosen.add(value);
  else chosen.delete(value);
  return [...new Set(options.map((option) => option.value))].filter((item) => chosen.has(item));
}

/** Both the option's help and the group's message must follow keyboard focus to the input. */
export function checkboxGroupDescription(
  id: string,
  index: number,
  description: string | undefined,
  help: string | undefined,
): string | undefined {
  return (
    [description ? `${id}-${index}-description` : undefined, help ? `${id}-help` : undefined]
      .filter(Boolean)
      .join(" ") || undefined
  );
}
