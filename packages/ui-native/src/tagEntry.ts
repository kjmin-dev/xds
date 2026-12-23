// How a TagInput takes a tag and what it suggests, kept apart from React Native so that Node's
// tests can hold it. The same rules as the other clients'.

type TagRules = { maxTags?: number | undefined; allowDuplicates: boolean };

const isTag = (tags: readonly string[], tag: string) =>
  tags.some((item) => item.toLowerCase() === tag.toLowerCase());

/** The name of the button that removes a tag. */
export function removeTagLabel(template: string, tag: string): string {
  return template.replaceAll("{name}", tag);
}

/** Whether the field takes no more tags. */
export function isFull(tags: readonly string[], maxTags: number | undefined): boolean {
  return maxTags !== undefined && tags.length >= maxTags;
}

/** The tags with what was typed as one more, or undefined where the field does not take it. */
export function addTag(
  tags: readonly string[],
  typed: string,
  { maxTags, allowDuplicates }: TagRules,
): string[] | undefined {
  const tag = typed.trim();
  if (!tag || isFull(tags, maxTags)) return undefined;
  if (!allowDuplicates && isTag(tags, tag)) return undefined;
  return [...tags, tag];
}

/**
 * The suggestions to list under a field that has the focus: those that hold what is typed,
 * whatever its case, without the ones chosen already.
 */
export function tagSuggestions(
  suggestions: readonly string[] | undefined,
  typed: string,
  tags: readonly string[],
  { maxTags, allowDuplicates }: TagRules,
): string[] {
  if (!suggestions || isFull(tags, maxTags)) return [];
  const query = typed.trim().toLowerCase();
  return suggestions.filter(
    (item) => (allowDuplicates || !isTag(tags, item)) && item.toLowerCase().includes(query),
  );
}
