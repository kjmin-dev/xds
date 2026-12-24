import { type CompositionKey, isCompositionKey } from "./composition.ts";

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

/** What a TagInput keeps of its suggestions while it has the focus. */
export type TagSuggestionState = {
  /** Escape closes the list, and typing or an arrow key opens it again. */
  open: boolean;
  /** The suggestion the arrow keys reached, by its place, or -1. */
  active: number;
};

export type TagInputAction =
  | { type: "add"; tag: string }
  | { type: "remove-last" }
  | { type: "suggestions"; state: TagSuggestionState };

/**
 * What a key does in the field of a TagInput, or `undefined` where the key is the field's own.
 * `shown` are the suggestions listed now, and `matches` those there would be with the list open.
 */
export function tagInputKey(
  event: CompositionKey & { readonly key: string },
  {
    draft,
    tags,
    matches,
    state,
  }: {
    draft: string;
    tags: number;
    matches: readonly string[];
    state: TagSuggestionState;
  },
): TagInputAction | undefined {
  // The key ends a syllable that an input method is still composing, not the tag.
  if (isCompositionKey(event)) return undefined;
  const shown = state.open ? matches : [];
  switch (event.key) {
    case "ArrowDown":
    case "ArrowUp": {
      if (matches.length === 0) return undefined;
      const step = event.key === "ArrowDown" ? 1 : -1;
      const from = shown.length > 0 ? Math.min(state.active, shown.length - 1) : -1;
      const next = from < 0 && step < 0 ? matches.length - 1 : from + step;
      return {
        type: "suggestions",
        state: { open: true, active: (next + matches.length) % matches.length },
      };
    }
    case "Escape":
      if (shown.length === 0) return undefined;
      return { type: "suggestions", state: { open: false, active: -1 } };
    case "Enter": {
      const tag = shown[state.active] ?? draft;
      return tag.trim() ? { type: "add", tag } : undefined;
    }
    case ",":
      return draft.trim() ? { type: "add", tag: draft } : undefined;
    case "Backspace":
      return !draft && tags > 0 ? { type: "remove-last" } : undefined;
    default:
      return undefined;
  }
}

/** The id of a suggestion, for the field to point at. */
export const tagSuggestionId = (listId: string, index: number) => `${listId}-${index}`;

/**
 * What the field of a TagInput with suggestions says of them: a combobox, whose list is open or
 * not, and the suggestion the arrow keys reached. Without any it is a plain text field.
 */
export function tagInputAttributes(
  listId: string,
  suggestions: readonly string[] | undefined,
  shown: readonly string[],
  active: number,
) {
  if (!suggestions || suggestions.length === 0) return {};
  const open = shown.length > 0;
  return {
    role: "combobox",
    "aria-autocomplete": "list",
    "aria-expanded": open ? "true" : "false",
    // Escape closes the list; once it is closed the key is for what the field sits in, such as a
    // dialog (escape.ts).
    "data-uses-escape": open ? "" : undefined,
    "aria-controls": open ? listId : undefined,
    "aria-activedescendant":
      shown[active] === undefined ? undefined : tagSuggestionId(listId, active),
  } as const;
}

/** Scrolls the list to the suggestion the arrow keys reached, once it is drawn. */
export function revealTagSuggestion(listId: string, index: number): void {
  requestAnimationFrame(() => {
    document.getElementById(tagSuggestionId(listId, index))?.scrollIntoView({ block: "nearest" });
  });
}
