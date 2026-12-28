import { size, space, typography } from "@acme/tokens";
import { type CompositionKey, isCompositionKey } from "./composition.ts";
import { leaveEscapeToFields } from "./escape.ts";
import { createRowScroller, type RowHeights, type RowScroller } from "./virtual-rows.ts";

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
  /**
   * False shows the commands as they are given, whatever is typed: for an app that searches by
   * itself, such as on a server, as `onQueryChange` tells it what is typed.
   */
  filter?: boolean;
  /**
   * While the app gets the commands: an empty list says so, in place of saying that nothing
   * matches. Commands that are already listed stay until others come.
   */
  loading?: boolean;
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

type Haystack = { source: string; label: string; all: string };

/** What each command was last searched by: the text it had, and its label and all of it folded. */
const foldedHaystacks = new WeakMap<CommandPaletteItem, Haystack>();

function commandHaystack(item: CommandPaletteItem): Haystack {
  const texts = [item.label, item.description ?? "", item.group ?? "", ...(item.keywords ?? [])];
  // Read each time, and only the folding kept: an app may edit a command in place (a reactive
  // object in Vue, `$state` in Svelte), and a list that did not read the text would not follow it.
  const source = texts.join("\n");
  const cached = foldedHaystacks.get(item);
  if (cached?.source === source) return cached;
  const haystack = { source, label: foldQuery(item.label), all: texts.map(foldQuery).join(" ") };
  foldedHaystacks.set(item, haystack);
  return haystack;
}

/** Whether one of the words of `text`, which starts after anything but a letter or a digit, starts with `word`. */
function startsWord(text: string, word: string): boolean {
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1)) {
    if (at === 0 || !/[\p{L}\p{N}]/u.test(text.charAt(at - 1))) return true;
  }
  return false;
}

/**
 * How well a command answers `words`, those of the query `needle`, from 0, the best: its label
 * starts with the query, words of its label start with every one, its label holds every one, or
 * they are in its label, description, group and keywords together. `undefined` where one is in
 * none of them.
 */
function commandRank(
  { label, all }: Haystack,
  needle: string,
  words: readonly string[],
): number | undefined {
  if (!words.every((word) => all.includes(word))) return undefined;
  if (label.startsWith(needle)) return 0;
  if (words.every((word) => startsWord(label, word))) return 1;
  return words.every((word) => label.includes(word)) ? 2 : 3;
}

/**
 * The commands that hold every word that was typed, in any order, as they are listed: the best
 * answers first, and with them their groups. Those that answer as well as each other, and all of
 * them before anything is typed, stay in the order they were given.
 */
export function filterCommands(
  commands: readonly CommandPaletteItem[],
  query: string,
): CommandPaletteItem[] {
  const needle = foldQuery(query);
  if (!needle) return groupCommands(commands).flatMap((group) => group.items);
  const words = needle.split(/\s+/);
  const ranked: CommandPaletteItem[][] = [[], [], [], []];
  for (const item of commands) {
    const rank = commandRank(commandHaystack(item), needle, words);
    if (rank !== undefined) ranked[rank]?.push(item);
  }
  return groupCommands(ranked.flat()).flatMap((group) => group.items);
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

/**
 * A line of a palette's list: the name of a group, or a command. A long palette draws only the
 * lines in view (`isVirtual`), and works out from what each holds where it is.
 */
export type CommandPaletteLine =
  | { readonly heading: string }
  | { readonly item: CommandPaletteItem; readonly description: string | undefined };

/** The lines of a list of `commands`, which are in the order of `filterCommands`. */
export function commandLines(commands: readonly CommandPaletteItem[]): CommandPaletteLine[] {
  const lines: CommandPaletteLine[] = [];
  let group: string | undefined;
  for (const item of commands) {
    if (item.group && item.group !== group) lines.push({ heading: item.group });
    group = item.group;
    lines.push({ item, description: item.description });
  }
  return lines;
}

/** A group of the lines drawn: its commands among them, and whether its name is there too. */
export type DrawnCommandGroup = CommandPaletteGroup & { named: boolean };

/** The lines drawn, group by group. The first may have its name, and commands, out of view. */
export function drawnCommandGroups(lines: readonly CommandPaletteLine[]): DrawnCommandGroup[] {
  const groups: DrawnCommandGroup[] = [];
  for (const line of lines) {
    const label = "heading" in line ? line.heading : line.item.group;
    let last = groups.at(-1);
    if (!last || last.label !== label) {
      last = { label, items: [], named: false };
      groups.push(last);
    }
    if ("heading" in line) last.named = true;
    else last.items.push(line.item);
  }
  return groups;
}

/** The rows of a palette's list, in order: what measures them and finds them in the page. */
export const COMMAND_PALETTE_ROWS = `.${COMMAND_PALETTE_PARTS.groupLabel}, .${COMMAND_PALETTE_PARTS.item}`;

const GAP = space[1];
const COMMAND_HEIGHT = Math.max(size.pointer.controlMd, typography.body.lineHeight + 2 * space[2]);

/** The tokens' heights for a pointer, each with the gap after it, until the rows are measured. */
const ROW_HEIGHTS: RowHeights = {
  plain: COMMAND_HEIGHT + GAP,
  described: COMMAND_HEIGHT + space["0_5"] + typography.detail.lineHeight + GAP,
  heading: typography.footnote.lineHeight + 2 * space[1] + GAP,
};

/** What follows the scrolling of a palette's list, for one that draws only the lines in view. */
export function createCommandScroller(): RowScroller {
  return createRowScroller({ heights: ROW_HEIGHTS, gaps: true });
}

/**
 * `revealCommand` for a list that draws only the lines in view: the highlighted command, of place
 * `index` among `commands`, may not be drawn yet.
 */
export function revealCommandLine(
  scroller: RowScroller,
  lines: readonly CommandPaletteLine[],
  command?: CommandPaletteItem,
): void {
  const line = lines.findIndex((candidate) => "item" in candidate && candidate.item === command);
  const first = lines.findIndex((candidate) => "item" in candidate);
  // The first command brings the name over it too, as the first answer to a new search does.
  scroller.reveal({ index: command === undefined || line === first ? 0 : line });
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

/**
 * Brings the highlighted command into view, once it is drawn. The first one, and the first answer
 * to a new search, which gives no `id`, bring the start of the list with the name of its group.
 */
export function revealCommand(listId: string, id?: string): void {
  requestAnimationFrame(() => {
    const list = document.getElementById(listId);
    const command = id === undefined ? null : document.getElementById(`${listId}-${id}`);
    if (!list) return;
    if (!command || command === list.querySelector('[role="option"]')) list.scrollTop = 0;
    else command.scrollIntoView({ block: "nearest" });
  });
}

/**
 * Whether the pointer itself moved. As the list scrolls under a still pointer, the browser tells
 * the row that comes under it of a pointer too, which must not take the highlight from the keys.
 */
export function pointerMoved(event: { movementX: number; movementY: number }): boolean {
  return event.movementX !== 0 || event.movementY !== 0;
}
