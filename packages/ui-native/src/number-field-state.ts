/** Locale separators are normalized without interpreting incomplete edits as zero. */
export function parseNumberField(text: string, locale: string): number | null | undefined {
  if (text.trim() === "") return null;
  const parts = new Intl.NumberFormat(locale).formatToParts(-12345.6);
  let normalized = text;
  for (const part of parts) {
    if (part.type === "group" || part.type === "literal")
      normalized = normalized.replaceAll(part.value, "");
    if (part.type === "decimal") normalized = normalized.replaceAll(part.value, ".");
    if (part.type === "minusSign") normalized = normalized.replaceAll(part.value, "-");
  }
  for (let digit = 0; digit < 10; digit++)
    normalized = normalized.replaceAll(
      new Intl.NumberFormat(locale, { useGrouping: false }).format(digit),
      String(digit),
    );
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return undefined;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : undefined;
}

export function stepNumberField(
  value: number | null,
  direction: number,
  step: number,
  min = -Infinity,
  max = Infinity,
): number {
  const next = value === null ? 0 : Number((value + direction * step).toPrecision(15));
  return Math.max(min, Math.min(max, next));
}
