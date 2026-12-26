import { type CompositionKey, isCompositionKey } from "./composition.ts";
import { leaveEscapeToFields } from "./escape.ts";

export type CommandPaletteItem = {
  id: string;
  label: string;
  description?: string;
  group?: string;
  shortcut?: string;
  disabled?: boolean;
  keywords?: readonly string[];
};

export type CommandPaletteBaseProps = {
  open: boolean;
  label: string;
  commands: readonly CommandPaletteItem[];
  placeholder?: string;
  empty?: string;
  shortcut?: boolean;
};

export const COMMAND_PALETTE_PARTS = {
  root: "acme-command-palette",
  backdrop: "acme-command-palette__backdrop",
  positioner: "acme-command-palette__positioner",
  surface: "acme-command-palette__surface",
  search: "acme-command-palette__search",
  input: "acme-command-palette__input",
  list: "acme-command-palette__list",
  group: "acme-command-palette__group",
  groupLabel: "acme-command-palette__group-label",
  item: "acme-command-palette__item",
  itemText: "acme-command-palette__item-text",
  itemLabel: "acme-command-palette__item-label",
  itemDescription: "acme-command-palette__item-description",
  empty: "acme-command-palette__empty",
} as const;

function foldQuery(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** What each command was last searched by: the text it had, and the same folded. */
const foldedHaystacks = new WeakMap<CommandPaletteItem, { source: string; folded: string }>();

function commandHaystack(item: CommandPaletteItem): string {
  const texts = [item.label, item.description ?? "", item.group ?? "", ...(item.keywords ?? [])];
  // Read each time, and only the folding kept: an app may edit a command in place (a reactive
  // object in Vue, `$state` in Svelte), and a list that did not read the text would not follow it.
  const source = texts.join("\n");
  const cached = foldedHaystacks.get(item);
  if (cached?.source === source) return cached.folded;
  const folded = texts.map(foldQuery).join(" ");
  foldedHaystacks.set(item, { source, folded });
  return folded;
}

/** The commands that hold what was typed, in the order they are listed: group by group. */
export function filterCommands(
  commands: readonly CommandPaletteItem[],
  query: string,
): CommandPaletteItem[] {
  const needle = foldQuery(query);
  const found = needle
    ? commands.filter((item) => commandHaystack(item).includes(needle))
    : commands;
  return groupCommands(found).flatMap((group) => group.items);
}

/** Maps each command object to its flat index in O(N) so grouped rendering avoids O(N²) `indexOf`. */
export function commandIndexMap(
  commands: readonly CommandPaletteItem[],
): Map<CommandPaletteItem, number> {
  const indices = new Map<CommandPaletteItem, number>();
  for (let i = 0; i < commands.length; i++) {
    const item = commands[i];
    if (item !== undefined) indices.set(item, i);
  }
  return indices;
}

export type CommandPaletteGroup = {
  label?: string;
  items: CommandPaletteItem[];
};

export function groupCommands(commands: readonly CommandPaletteItem[]): CommandPaletteGroup[] {
  const groups: CommandPaletteGroup[] = [];
  const byLabel = new Map<string | undefined, CommandPaletteGroup>();
  for (const item of commands) {
    let group = byLabel.get(item.group);
    if (!group) {
      group = { label: item.group, items: [] };
      byLabel.set(item.group, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

export function nextEnabledCommandIndex(
  commands: readonly CommandPaletteItem[],
  current: number,
  step: 1 | -1,
): number {
  const len = commands.length;
  if (len === 0) return -1;
  for (let offset = 1; offset <= len; offset++) {
    const idx = (current + step * offset + len) % len;
    if (!commands[idx]?.disabled) return idx;
  }
  return -1;
}

export function firstEnabledCommandIndex(commands: readonly CommandPaletteItem[]): number {
  return commands.findIndex((item) => !item.disabled);
}

export function lastEnabledCommandIndex(commands: readonly CommandPaletteItem[]): number {
  for (let i = commands.length - 1; i >= 0; i--) {
    if (!commands[i]?.disabled) return i;
  }
  return -1;
}

/**
 * What every library gives Zag's dialog machine for a CommandPalette, beside its id and the
 * elements the focus goes to: the field, and as it closes what had the focus before. Escape and a
 * press beside it ask to close it.
 */
export function commandPaletteOptions({
  open,
  label,
  onOpenChange,
}: Pick<CommandPaletteBaseProps, "open" | "label"> & {
  onOpenChange: ((open: boolean) => void) | undefined;
}) {
  return {
    open,
    "aria-label": label,
    onOpenChange: (details: { open: boolean }) => {
      if (!details.open) onOpenChange?.(false);
    },
    onEscapeKeyDown: leaveEscapeToFields,
  };
}

/** What a key does in a palette: moves the highlight to a place in the list, or chooses. */
export type CommandPaletteAction = { type: "move"; index: number } | { type: "choose"; id: string };

/**
 * For a key pressed anywhere in a palette, or `undefined` where the key is the field's own or the
 * input method's. `commands` are those listed, and `active` is the place of the highlight.
 */
export function commandPaletteKey(
  event: CompositionKey & { readonly key: string },
  commands: readonly CommandPaletteItem[],
  active: number,
): CommandPaletteAction | undefined {
  if (isCompositionKey(event)) return undefined;
  switch (event.key) {
    case "ArrowDown":
      return { type: "move", index: nextEnabledCommandIndex(commands, active, 1) };
    case "ArrowUp":
      return { type: "move", index: nextEnabledCommandIndex(commands, active, -1) };
    case "Home":
      return { type: "move", index: firstEnabledCommandIndex(commands) };
    case "End":
      return { type: "move", index: lastEnabledCommandIndex(commands) };
    case "Enter": {
      const target = commands[active];
      return target && !target.disabled ? { type: "choose", id: target.id } : undefined;
    }
    default:
      return undefined;
  }
}

/**
 * While a palette is open: keeps from Zag the Escape that drops a word an input method is
 * composing. Zag knows it where the event says that a composition is open, and Safari marks it with
 * a code alone (composition.ts). It listens on the window, which hears a key before the document,
 * where Zag does, and leaves the key to the input method. Returns what stops it.
 */
export function keepComposedEscape(): () => void {
  const keep = (event: KeyboardEvent) => {
    if (event.key === "Escape" && isCompositionKey(event)) event.stopPropagation();
  };
  window.addEventListener("keydown", keep, true);
  return () => window.removeEventListener("keydown", keep, true);
}

/**
 * For the field of a palette as it is drawn: takes the focus at once. Zag does a frame later, and
 * a key pressed before that would be lost to the page: a person types on as soon as the shortcut
 * is pressed. Returns what to call as the palette closes. Zag gives the focus back only once it
 * has taken it, so a palette closed within that frame gives it back to `opener` here.
 */
export function focusPaletteField(
  field: HTMLElement,
  opener: () => HTMLElement | null,
): () => void {
  field.focus({ preventScroll: true });
  return () => {
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active !== null && active !== document.body) return;
      const target = opener();
      if (target?.isConnected) target.focus({ preventScroll: true });
    });
  };
}
