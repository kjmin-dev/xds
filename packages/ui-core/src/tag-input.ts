export type TagInputSize = "sm" | "md";

export type TagInputBaseProps = {
  label: string;
  values?: readonly string[];
  defaultValues?: readonly string[];
  suggestions?: readonly string[];
  placeholder?: string;
  description?: string;
  error?: string;
  maxTags?: number;
  allowDuplicates?: boolean;
  disabled?: boolean;
  size?: TagInputSize;
  removeLabel?: string;
};

export const TAG_INPUT_PARTS = {
  root: "acme-tag-input",
  label: "acme-tag-input__label",
  box: "acme-tag-input__box",
  tags: "acme-tag-input__tags",
  input: "acme-tag-input__input",
  suggestions: "acme-tag-input__suggestions",
  suggestion: "acme-tag-input__suggestion",
  description: "acme-tag-input__description",
  error: "acme-tag-input__error",
} as const;

export function addTagValue(
  current: readonly string[],
  raw: string,
  options: { maxTags?: number; allowDuplicates?: boolean } = {},
): string[] | null {
  const next = raw.trim();
  if (!next) return null;
  if (options.maxTags !== undefined && current.length >= options.maxTags) return null;
  if (!options.allowDuplicates && current.some((tag) => tag.toLowerCase() === next.toLowerCase())) {
    return null;
  }
  return [...current, next];
}

export function removeTagAt(current: readonly string[], index: number): string[] {
  return current.filter((_, i) => i !== index);
}

export function filterTagSuggestions(
  suggestions: readonly string[] | undefined,
  query: string,
  current: readonly string[],
  allowDuplicates?: boolean,
): string[] {
  if (!suggestions || suggestions.length === 0) return [];
  const needle = query.trim().toLowerCase();
  const existing = new Set(current.map((t) => t.toLowerCase()));
  return suggestions.filter((item) => {
    if (!allowDuplicates && existing.has(item.toLowerCase())) return false;
    return !needle || item.toLowerCase().includes(needle);
  });
}

export function formatRemoveTagLabel(template: string, name: string): string {
  return template.includes("{name}") ? template.replace("{name}", name) : `${template} ${name}`;
}
