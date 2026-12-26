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

function split(text: string, separators: readonly string[]): string[] {
  let parts = [text];
  for (const separator of separators) parts = parts.flatMap((part) => part.split(separator));
  return parts;
}

/**
 * The digits of the whole part, or `undefined` where a separator does not stand between
 * thousands. The key of a phone's number pad is the decimal separator of the phone's region, not
 * of the field's locale, so to drop the comma of "1,5" would make fifteen of one and a half.
 */
function ungroup(whole: string, format: LocaleFormat): string | undefined {
  // Locales whose grouping separator is a narrow/non-breaking space also accept typed ASCII spaces.
  const groups = format.whitespaceGroup ? whole.split(/\s/) : split(whole, format.groups);
  const first = groups[0] ?? "";
  if (groups.length === 1) return first;
  const thousands = groups.at(-1) ?? "";
  // India groups by two above the thousands.
  const between = groups.slice(1, -1);
  const grouped =
    /^\d{1,3}$/.test(first) &&
    /^\d{3}$/.test(thousands) &&
    between.every((group) => /^\d{2,3}$/.test(group));
  return grouped ? groups.join("") : undefined;
}

/** Locale separators are normalized without interpreting incomplete edits as zero. */
export function parseNumberField(text: string, locale: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const format = getLocaleFormat(locale);
  let ascii = trimmed;
  for (const minus of format.minusSigns) ascii = ascii.replaceAll(minus, "-");
  for (const [localized, digit] of format.digits) ascii = ascii.replaceAll(localized, digit);
  const [, sign = "", unsigned = ""] = /^([+-]?)(.*)$/s.exec(ascii) ?? [];
  const [whole = "", ...fraction] = split(unsigned, format.decimals);
  if (fraction.length > 1) return undefined;
  const digits = ungroup(whole, format);
  if (digits === undefined) return undefined;
  const normalized = [digits, ...fraction].join(".");
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return undefined;
  const value = Number(sign + normalized);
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
