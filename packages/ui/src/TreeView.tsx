import { chevronDown, chevronRight } from "@acme/tokens/icons";
import {
  classes,
  createRowScroller,
  enterTreeBranch,
  isVirtual,
  rootAttributes,
  sameRowProps,
  treeCollection,
  treeOptions,
  treeSelection,
  type TreeNode,
  type TreeViewBaseProps,
  treeViewMachine,
} from "@acme/ui-core";
import { normalizeProps, useMachine, type PropTypes } from "@zag-js/react";
import * as tree from "@zag-js/tree-view";
import {
  type CSSProperties,
  memo,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useDirection } from "./direction.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";
import { useVirtualRows } from "./virtual-rows.ts";

export type { TreeNode } from "@acme/ui-core";
export type TreeViewProps = TreeViewBaseProps &
  RootProps & {
    onExpandedChange?: (ids: string[]) => void;
    onSelectedChange?: (ids: string[]) => void;
  };

export function TreeView(props: TreeViewProps) {
  const [ranges] = useState(treeSelection);
  const [scroller] = useState(() => createRowScroller({ rowHeight: 36 }));
  const rootRef = useRef<HTMLDivElement>(null);
  const visibleNodesRef = useRef<readonly { node: TreeNode }[]>([]);
  const collection = useMemo(() => treeCollection(props.nodes), [props.nodes]);
  const dir = useDirection(rootRef);
  const service = useMachine(treeViewMachine, {
    id: useId(),
    ...treeOptions(props),
    dir,
    collection,
    onExpandedChange: (details) => props.onExpandedChange?.(details.expandedValue),
    onSelectionChange: (details) => props.onSelectedChange?.(details.selectedValue),
    onFocusChange: (details) => {
      const focused = details.focusedValue;
      const nodes = visibleNodesRef.current;
      if (!focused || !isVirtual(nodes)) return;
      const index = nodes.findIndex((row) => row.node.id === focused);
      if (index < 0) return;
      scroller.reveal({ index });
      queueMicrotask(() => {
        const root = rootRef.current;
        if (!root) return;
        const active = document.activeElement;
        if (active && active !== document.body && !root.contains(active)) return;
        const target = root.querySelector<HTMLElement>(
          `[data-tree-view-node][data-value="${CSS.escape(focused)}"]`,
        );
        if (target && document.activeElement !== target) target.focus({ preventScroll: true });
      });
    },
  });
  const api = tree.connect<PropTypes, TreeNode>(service, normalizeProps);
  const labels = useLabels();
  const visibleNodes = api.getVisibleNodes();
  const virtual = isVirtual(visibleNodes);
  const drawn = useVirtualRows(
    scroller,
    virtual,
    visibleNodes,
    true,
    () => rootRef.current,
    ".acme-tree-view__item",
  );

  const hostRef = useRef<{
    multiple: boolean;
    selected: readonly string[];
    select: (ids: string[]) => void;
    virtual: boolean;
  }>({
    multiple: false,
    selected: [],
    select: () => {},
    virtual: false,
  });

  useLayoutEffect(() => {
    visibleNodesRef.current = visibleNodes;
    hostRef.current = {
      multiple: props.multiple === true,
      selected: api.selectedValue,
      select: (ids) => api.setSelectedValue(ids),
      virtual,
    };
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return ranges.follow(root, {
      multiple: () => hostRef.current.multiple,
      selected: () => hostRef.current.selected,
      select: (ids) => hostRef.current.select(ids),
      visibleRows: () =>
        visibleNodesRef.current.map((row) => ({
          id: row.node.id,
          disabled: Boolean(row.node.disabled),
        })),
      reveal: (nodeId) => {
        if (!hostRef.current.virtual) return;
        const index = visibleNodesRef.current.findIndex((row) => row.node.id === nodeId);
        if (index >= 0) scroller.reveal({ index });
      },
    });
  }, [ranges, scroller]);

  return (
    <div
      {...api.getTreeProps()}
      {...rootAttributes(props)}
      ref={rootRef}
      role="tree"
      aria-label={props.label}
      aria-labelledby={undefined}
      className={classes("acme-tree-view", props.className)}
      style={drawn.style ? { ...props.style, ...drawn.style } : props.style}
    >
      {drawn.items.map((row) => {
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
