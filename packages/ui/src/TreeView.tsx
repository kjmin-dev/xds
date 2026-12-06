import { chevronDown, chevronRight } from "@acme/tokens/icons";
import {
  classes,
  rootAttributes,
  sameRowProps,
  enterTreeBranch,
  treeCollection,
  treeOptions,
  treeSelection,
  type TreeNode,
  type TreeViewBaseProps,
} from "@acme/ui-core";
import { normalizeProps, useMachine, type PropTypes } from "@zag-js/react";
import * as tree from "@zag-js/tree-view";
import { type CSSProperties, memo, useId, useMemo, useState } from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { TreeNode } from "@acme/ui-core";
export type TreeViewProps = TreeViewBaseProps &
  RootProps & {
    onExpandedChange?: (ids: string[]) => void;
    onSelectedChange?: (ids: string[]) => void;
  };

export function TreeView(props: TreeViewProps) {
  const collection = useMemo(() => treeCollection(props.nodes), [props.nodes]);
  const service = useMachine(tree.machine, {
    id: useId(),
    ...treeOptions(props),
    collection,
    onExpandedChange: (details) => props.onExpandedChange?.(details.expandedValue),
    onSelectionChange: (details) => props.onSelectedChange?.(details.selectedValue),
  });
  const api = tree.connect<PropTypes, TreeNode>(service, normalizeProps);
  const labels = useLabels();
  const [ranges] = useState(treeSelection);
  return (
    <div
      {...api.getTreeProps()}
      {...rootAttributes(props)}
      ref={(root) =>
        root
          ? ranges.follow(root, {
              multiple: () => props.multiple === true,
              selected: () => api.selectedValue,
              select: (ids) => api.setSelectedValue(ids),
            })
          : undefined
      }
      role="tree"
      aria-label={props.label}
      aria-labelledby={undefined}
      className={classes("acme-tree-view", props.className)}
      style={props.style}
    >
      {api.getVisibleNodes().map((row) => {
        const state = api.getNodeState(row);
        // Zag makes the style anew for every row on every change, and it holds the depth alone.
        // Given as a number, a row whose depth is the same compares the same and is not drawn
        // again when the focus moves between two others.
        const { style: _style, ...item } = api.getNodeProps(row);
        return (
          <TreeRow
            key={row.node.id}
            node={row.node}
            depth={state.depth}
            expanded={state.expanded}
            label={state.expanded ? labels.collapse : labels.expand}
            item={item}
            toggle={state.isBranch ? api.getNodeExpandTriggerProps(row) : undefined}
          />
        );
      })}
    </div>
  );
}

type TreeRowProps = {
  node: TreeNode;
  depth: number;
  expanded: boolean;
  label: string;
  item: PropTypes["element"];
  toggle: PropTypes["element"] | undefined;
};
const TreeRow = memo(
  ({ node, depth, expanded, label, item, toggle }: TreeRowProps) => (
    <div
      {...item}
      style={{ "--depth": depth } as CSSProperties}
      tabIndex={item.tabIndex}
      role="treeitem"
      onKeyDown={enterTreeBranch}
      aria-label={node.label}
      className="acme-tree-view__item"
    >
      {toggle ? (
        <span {...toggle} title={label} className="acme-tree-view__toggle">
          <Icon icon={expanded ? chevronDown : chevronRight} size="sm" />
        </span>
      ) : (
        <span className="acme-tree-view__indent" />
      )}
      {node.icon && <Icon icon={node.icon} size="sm" />}
      {node.label}
    </div>
  ),
  sameRowProps,
);
