import type { IconName } from "@acme/tokens";
import * as tree from "@zag-js/tree-view";
import { isControlled } from "./root.ts";

export type TreeNode = {
  id: string;
  label: string;
  icon?: IconName;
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
    dir: globalThis.document?.documentElement.dir === "rtl" ? "rtl" : "ltr",
    translations: { treeLabel: props.label },
    selectionMode: props.multiple ? "multiple" : "single",
    expandedValue: isControlled(supplied, "expanded") ? [...(props.expanded ?? [])] : undefined,
    selectedValue: isControlled(supplied, "selected") ? [...(props.selected ?? [])] : undefined,
    defaultExpandedValue: [...(props.defaultExpanded ?? [])],
    defaultSelectedValue: [...(props.defaultSelected ?? [])],
  };
}

/** Zag also supports treegrids. In a single-column tree, forward enters the first child. */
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
  const child = row.nextElementSibling;
  if (child instanceof HTMLElement && child.getAttribute("role") === "treeitem") {
    event.preventDefault();
    child.focus();
  }
}
