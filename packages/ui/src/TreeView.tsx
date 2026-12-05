import {
  classes,
  rootAttributes,
  sameRowProps,
  enterTreeBranch,
  treeCollection,
  treeOptions,
  type TreeNode,
  type TreeViewBaseProps,
} from "@acme/ui-core";
import { normalizeProps, useMachine, type PropTypes } from "@zag-js/react";
import * as tree from "@zag-js/tree-view";
import { memo, useId, useMemo } from "react";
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
  return (
    <div
      {...api.getTreeProps()}
      {...rootAttributes(props)}
      role="tree"
      aria-label={props.label}
      aria-labelledby={undefined}
      className={classes("acme-tree-view", props.className)}
      style={props.style}
    >
      {api.getVisibleNodes().map((row) => {
        const state = api.getNodeState(row);
        return (
          <TreeRow
            key={row.node.id}
            node={row.node}
            expanded={state.expanded}
            label={state.expanded ? labels.collapse : labels.expand}
            item={api.getNodeProps(row)}
            toggle={state.isBranch ? api.getNodeExpandTriggerProps(row) : undefined}
          />
        );
      })}
    </div>
  );
}

type TreeRowProps = {
  node: TreeNode;
  expanded: boolean;
  label: string;
  item: PropTypes["element"];
  toggle: PropTypes["element"] | undefined;
};
const TreeRow = memo(
  ({ node, expanded, label, item, toggle }: TreeRowProps) => (
    <div
      {...item}
      tabIndex={item.tabIndex}
      role="treeitem"
      onKeyDown={enterTreeBranch}
      aria-label={node.label}
      className="acme-tree-view__item"
    >
      {toggle ? (
        <span {...toggle} title={label} className="acme-tree-view__toggle">
          <Icon name={expanded ? "chevron-down" : "chevron-right"} size="sm" />
        </span>
      ) : (
        <span className="acme-tree-view__indent" />
      )}
      {node.icon && <Icon name={node.icon} size="sm" />}
      {node.label}
    </div>
  ),
  sameRowProps,
);
