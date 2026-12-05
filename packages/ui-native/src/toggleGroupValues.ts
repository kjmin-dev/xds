/** Normalizes active values to `options` order, filtering unknown values and respecting `multiple`. */
export function normalizeToggleValues<Value extends string>(
  options: readonly { value: Value }[],
  values: readonly Value[],
  multiple: boolean,
): Value[] {
  if (values.length === 0) return [];
  const active = new Set(values);
  const seen = new Set<Value>();
  const ordered: Value[] = [];
  for (const option of options) {
    if (active.has(option.value) && !seen.has(option.value)) {
      seen.add(option.value);
      ordered.push(option.value);
    }
  }
  return multiple ? ordered : ordered.slice(0, 1);
}

/** Next active values after pressing `target`, ordered to follow `options`. */
export function nextToggleValues<Value extends string>(
  options: readonly { value: Value; disabled?: boolean }[],
  current: readonly Value[],
  target: Value,
  multiple: boolean,
): Value[] {
  const option = options.find((item) => item.value === target);
  if (!option || option.disabled) return [...current];
  const active = current.includes(target);
  if (!multiple) return active ? [] : [target];
  const next = active ? current.filter((value) => value !== target) : [...current, target];
  return normalizeToggleValues(options, next, true);
}
