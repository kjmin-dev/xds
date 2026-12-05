type LocaleFormat = {
  groups: readonly string[];
  whitespaceGroup: boolean;
  decimals: readonly string[];
  minusSigns: readonly string[];
  digits: readonly (readonly [string, string])[];
};

const localeFormats = new Map<string, LocaleFormat>();

function getLocaleFormat(locale: string): LocaleFormat {
  const cached = localeFormats.get(locale);
  if (cached) return cached;
  const groups = new Set<string>();
  const decimals = new Set<string>();
  const minusSigns = new Set<string>(["\u2212"]);
  for (const part of new Intl.NumberFormat(locale).formatToParts(-12345.6)) {
    if (part.type === "group" || part.type === "literal") groups.add(part.value);
    if (part.type === "decimal") decimals.add(part.value);
    if (part.type === "minusSign") minusSigns.add(part.value);
  }
  const digitFormat = new Intl.NumberFormat(locale, { useGrouping: false });
  const digits: [string, string][] = [];
  for (let digit = 0; digit < 10; digit++) {
    const formatted = digitFormat.format(digit);
    const ascii = String(digit);
    if (formatted !== ascii) digits.push([formatted, ascii]);
  }
  const groupList = [...groups];
  const entry: LocaleFormat = {
    groups: groupList,
    whitespaceGroup: groupList.some((group) => /^\s+$/.test(group)),
    decimals: [...decimals],
    minusSigns: [...minusSigns],
    digits,
  };
  localeFormats.set(locale, entry);
  return entry;
}

/** Locale separators are normalized without interpreting incomplete edits as zero. */
export function parseNumberField(text: string, locale: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const format = getLocaleFormat(locale);
  let normalized = trimmed;
  for (const group of format.groups) normalized = normalized.replaceAll(group, "");
  // Locales whose grouping separator is a narrow/non-breaking space also accept typed ASCII spaces.
  if (format.whitespaceGroup) normalized = normalized.replace(/\s+/g, "");
  for (const decimal of format.decimals) normalized = normalized.replaceAll(decimal, ".");
  for (const minus of format.minusSigns) normalized = normalized.replaceAll(minus, "-");
  for (const [localized, ascii] of format.digits) {
    normalized = normalized.replaceAll(localized, ascii);
  }
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return undefined;
  const value = Number(normalized);
  if (!Number.isFinite(value)) return undefined;
  return value === 0 ? 0 : value;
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
