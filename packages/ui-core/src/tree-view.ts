import type { IconGlyph } from "@acme/tokens";
import * as tree from "@zag-js/tree-view";
import { isControlled } from "./root.ts";

export type TreeNode = {
  id: string;
  label: string;
  icon?: IconGlyph;
  disabled?: boolean;
  children?: readonly TreeNode[];
};

export type TreeViewBaseProps = {
  label: string;
  nodes: readonly TreeNode[];
  expanded?: readonly string[];
  defaultExpanded?: readonly string[];
  selected?: readonly string[];
  defaultSelected?: readonly string[];
  multiple?: boolean;
};

export function treeCollection(
  nodes: readonly TreeNode[],
): NonNullable<tree.Props<TreeNode>["collection"]> {
  return tree.collection<TreeNode>({
    rootNode: { id: "", label: "", children: nodes },
    nodeToValue: (node) => node.id,
    nodeToString: (node) => node.label,
    nodeToChildren: (node) => (node.children ? [...node.children] : []),
  });
}

export function treeOptions(
  props: TreeViewBaseProps,
  supplied: object = props,
): Omit<tree.Props<TreeNode>, "id"> {
  return {
    translations: { treeLabel: props.label },
    selectionMode: props.multiple ? "multiple" : "single",
    expandedValue: isControlled(supplied, "expanded") ? [...(props.expanded ?? [])] : undefined,
    selectedValue: isControlled(supplied, "selected") ? [...(props.selected ?? [])] : undefined,
    defaultExpandedValue: [...(props.defaultExpanded ?? [])],
    defaultSelectedValue: [...(props.defaultSelected ?? [])],
  };
}

/**
 * Zag's tree machine, but for Space in a tree of several, which Zag takes as a press with Ctrl.
 * Here it chooses the row alone, as Enter does.
 */
export const treeViewMachine: typeof tree.machine = /* @__PURE__ */ spaceAsEnter(tree.machine);

function spaceAsEnter(machine: typeof tree.machine): typeof tree.machine {
  return {
    ...machine,
    implementations: {
      ...machine.implementations,
      guards: {
        ...machine.implementations?.guards,
        isCtrlKey: ({ event }) => Boolean(event.ctrlKey) && event.src !== "keyboard",
      },
    },
  };
}

/**
 * For a row's `keydown`. Zag also supports treegrids, where the forward arrow goes to a row's
 * cells. In a tree of one column it enters an open branch, on its first row that can take the
 * focus.
 */
export function enterTreeBranch(event: {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  nativeEvent?: { isComposing?: boolean };
  isComposing?: boolean;
  currentTarget: EventTarget | null;
  preventDefault(): void;
}) {
  const row = event.currentTarget;
  if (!(row instanceof HTMLElement)) return;
  if (
    row.getAttribute("aria-disabled") === "true" &&
    ["Enter", " ", "ArrowLeft", "ArrowRight"].includes(event.key)
  ) {
    event.preventDefault();
    return;
  }
  if (
    event.altKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.metaKey ||
    event.isComposing ||
    event.nativeEvent?.isComposing
  )
    return;
  if (row.getAttribute("aria-expanded") !== "true") return;
  if (event.key !== (getComputedStyle(row).direction === "rtl" ? "ArrowLeft" : "ArrowRight"))
    return;
  // The rows are siblings, each with its level: those of the branch run on until one at the
  // branch's level or above. A disabled one is passed over, as Zag's own arrows pass over it; it
  // answers no arrow that would lead back out of it.
  const level = Number(row.getAttribute("aria-level"));
  for (
    let below = row.nextElementSibling;
    below instanceof HTMLElement && Number(below.getAttribute("aria-level")) > level;
    below = below.nextElementSibling
  ) {
    if (below.getAttribute("aria-disabled") === "true") continue;
    event.preventDefault();
    below.focus();
    return;
  }
}

/** A row as the tree shows it: the rows of a closed branch are not among them. */
export type TreeRow = { id: string; disabled: boolean };

/**
 * Where a range starts: the row last chosen on its own, or the focused one while there is none
 * or a closed branch hides it.
 */
export function treeAnchor(
  rows: readonly TreeRow[],
  anchor: string | undefined,
  focused: string,
): string {
  return anchor !== undefined && rows.some((row) => row.id === anchor) ? anchor : focused;
}

/** The rows from one to another that can be selected, in the order the tree shows them. */
export function treeRange(rows: readonly TreeRow[], from: string, to: string): string[] {
  const start = rows.findIndex((row) => row.id === from);
  const end = rows.findIndex((row) => row.id === to);
  if (end < 0) return [];
  const [first, last] = start < 0 ? [end, end] : [Math.min(start, end), Math.max(start, end)];
  return rows
    .slice(first, last + 1)
    .filter((row) => !row.disabled)
    .map((row) => row.id);
}

export type TreeStepKey = "ArrowDown" | "ArrowUp" | "Home" | "End";

/**
 * The row a key moves the focus to, as Zag moves it without Shift: over the disabled rows, and
 * nowhere from the last row down or the first row up.
 */
export function treeStep(
  rows: readonly TreeRow[],
  from: string,
  key: TreeStepKey,
): string | undefined {
  const enabled = rows.filter((row) => !row.disabled);
  if (key === "Home") return enabled[0]?.id;
  if (key === "End") return enabled.at(-1)?.id;
  const index = rows.findIndex((row) => row.id === from);
  if (index < 0) return undefined;
  return key === "ArrowDown"
    ? rows.slice(index + 1).find((row) => !row.disabled)?.id
    : rows.slice(0, index).findLast((row) => !row.disabled)?.id;
}

/** Whether two selections hold the same rows, in whatever order. */
export function sameTreeSelection(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/** What the ranges need of the tree they are in, read when a key or a press asks for one. */
export type TreeSelectionHost = {
  multiple(): boolean;
  selected(): readonly string[];
  select(ids: string[]): void;
  /** All visible rows in tree order (for virtualized trees where off-screen rows are not in the DOM). */
  visibleRows?: () => readonly TreeRow[];
  /** Scrolls a virtualized tree so the row with `id` is rendered and visible. */
  reveal?: (id: string) => void;
};

const TREE_ROW = "[data-tree-view-node]";
const TREE_TOGGLE = "[data-tree-view-node-expand-trigger]";
const isStepKey = (key: string): key is TreeStepKey =>
  key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End";

/**
 * The ranges of a tree with several selected rows: Shift with a press, an arrow, Home or End
 * selects from the anchor to the row, and Ctrl or Cmd with A selects every row, never a
 * disabled one. Zag's own ranges start from the first selected row, take the disabled rows and,
 * where a framework's machine answers an event at once, read the row from the event of the
 * focus they moved; so these answer first and keep the event from Zag.
 */
export function treeSelection() {
  let anchor: string | undefined;
  // The row a press began from. A library may follow the tree anew between the press and its
  // click, so this is kept with the anchor.
  let pressedFrom: string | undefined;
  return {
    /** Follows the tree while it is on the page. Returns what stops it. */
    follow(root: HTMLElement, host: TreeSelectionHost): () => void {
      const elements = () => [...root.querySelectorAll<HTMLElement>(TREE_ROW)];
      const idOf = (row: HTMLElement) => row.dataset.value ?? "";
      const isDisabled = (row: HTMLElement) => row.getAttribute("aria-disabled") === "true";
      const allRows = (): readonly TreeRow[] =>
        host.visibleRows
          ? host.visibleRows()
          : elements().map((row) => ({ id: idOf(row), disabled: isDisabled(row) }));
      const rowOf = (target: EventTarget | null) =>
        target instanceof Element ? target.closest<HTMLElement>(TREE_ROW) : null;
      const extend = (focused: string, to: string) => {
        const rows = allRows();
        // The focused row stands in for an anchor only until the next plain press: kept, the
        // rows that follow shrink back to it as they grew from it.
        anchor = treeAnchor(rows, anchor, focused);
        select(treeRange(rows, anchor, to));
      };
      const select = (ids: string[]) => {
        if (!sameTreeSelection(ids, host.selected())) host.select(ids);
      };
      const press = () => {
        // The press moves the focus to its row before the click; the tab stop is still on the
        // row the focus was last on.
        const stop = root.querySelector<HTMLElement>(`${TREE_ROW}[tabindex="0"]`);
        pressedFrom = stop ? idOf(stop) : undefined;
      };
      const click = (event: MouseEvent) => {
        if (!host.multiple() || event.button !== 0) return;
        const row = rowOf(event.target);
        if (!row || isDisabled(row)) return;
        // A press on the toggle opens or closes the branch and selects nothing.
        if (event.target instanceof Element && event.target.closest(TREE_TOGGLE)) return;
        if (!event.shiftKey || event.ctrlKey || event.metaKey) {
          anchor = idOf(row);
          return;
        }
        // Zag's handler is on the row and does not look at whether the event was answered.
        event.stopPropagation();
        event.preventDefault();
        extend(pressedFrom ?? idOf(row), idOf(row));
      };
      const key = (event: KeyboardEvent) => {
        if (!host.multiple() || event.defaultPrevented || event.isComposing || event.altKey) return;
        const row = rowOf(event.target);
        if (!row) return;
        if (event.key === "Enter" || event.key === " ") {
          if (!isDisabled(row)) anchor = idOf(row);
          return;
        }
        if (event.ctrlKey || event.metaKey) {
          if (event.key !== "a" || isDisabled(row)) return;
          // Zag leaves an event that was answered alone.
          event.preventDefault();
          select(
            allRows()
              .filter((each) => !each.disabled)
              .map((each) => each.id),
          );
          return;
        }
        if (!event.shiftKey || !isStepKey(event.key)) return;
        event.preventDefault();
        const rows = allRows();
        const to = treeStep(rows, idOf(row), event.key);
        if (to !== undefined) {
          host.reveal?.(to);
          const target = elements().find((each) => idOf(each) === to);
          if (target) target.focus();
        }
        extend(idOf(row), to ?? idOf(row));
      };
      root.addEventListener("pointerdown", press, true);
      root.addEventListener("click", click, true);
      root.addEventListener("keydown", key, true);
      return () => {
        root.removeEventListener("pointerdown", press, true);
        root.removeEventListener("click", click, true);
        root.removeEventListener("keydown", key, true);
      };
    },
  };
}
