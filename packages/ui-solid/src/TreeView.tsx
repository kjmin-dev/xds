import { chevronDown, chevronRight } from "@acme/tokens/icons";
import {
  classes,
  createRowScroller,
  enterTreeBranch,
  isVirtual,
  treeCollection,
  treeOptions,
  treeSelection,
  type TreeNode,
  type TreeViewBaseProps,
  treeViewMachine,
} from "@acme/ui-core";
import { normalizeProps, useMachine, type PropTypes } from "@zag-js/solid";
import * as tree from "@zag-js/tree-view";
import { createEffect, createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { createDirection } from "./direction.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { createItemProps } from "./rows.ts";
import { createVirtualRows } from "./virtual-rows.ts";

export type { TreeNode } from "@acme/ui-core";
export type TreeViewProps = TreeViewBaseProps &
  RootProps & {
    onExpandedChange?: (ids: string[]) => void;
    onSelectedChange?: (ids: string[]) => void;
  };

export function TreeView(props: TreeViewProps) {
  const labels = useLabels();
  const id = createUniqueId();
  const collection = createMemo(() => treeCollection(props.nodes));
  const scroller = createRowScroller({ rowHeight: 36 });
  const ranges = treeSelection();
  const [root, setRoot] = createSignal<HTMLDivElement>();
  const { direction, directionRef } = createDirection();
  const service = useMachine(treeViewMachine, () => ({
    id,
    ...treeOptions(props),
    dir: direction(),
    collection: collection(),
    onExpandedChange: (details: tree.ExpandedChangeDetails<TreeNode>) =>
      props.onExpandedChange?.(details.expandedValue),
    onSelectionChange: (details: tree.SelectionChangeDetails<TreeNode>) =>
      props.onSelectedChange?.(details.selectedValue),
    onFocusChange: (details: tree.FocusChangeDetails<TreeNode>) => {
      const focused = details.focusedValue;
      if (!focused || !virtual()) return;
      const index = rows().findIndex((node) => node.id === focused);
      if (index < 0) return;
      scroller.reveal({ index });
      queueMicrotask(() => {
        const element = root();
        if (!element) return;
        const active = document.activeElement;
        if (active && active !== document.body && !element.contains(active)) return;
        const target = element.querySelector<HTMLElement>(
          `[data-tree-view-node][data-value="${CSS.escape(focused)}"]`,
        );
        if (target && document.activeElement !== target) target.focus({ preventScroll: true });
      });
    },
  }));
  const api = createMemo(() => tree.connect<PropTypes, TreeNode>(service, normalizeProps));
  const rows = createMemo(() =>
    api()
      .getVisibleNodes()
      .map((row) => row.node),
  );
  const virtual = createMemo(() => isVirtual(rows()));
  const drawn = createVirtualRows(
    scroller,
    virtual,
    rows,
    () => true,
    () => root(),
    ".acme-tree-view__item",
  );

  createEffect(root, (element) =>
    element
      ? ranges.follow(element, {
          multiple: () => props.multiple === true,
          selected: () => api().selectedValue,
          select: (ids) => api().setSelectedValue(ids),
          visibleRows: () =>
            rows().map((node) => ({ id: node.id, disabled: Boolean(node.disabled) })),
          reveal: (nodeId) => {
            const index = rows().findIndex((node) => node.id === nodeId);
            if (index >= 0) scroller.reveal({ index });
          },
        })
      : undefined,
  );

  const mergedStyle = () => {
    const vStyle = drawn.style();
    if (!vStyle) return props.style;
    if (typeof props.style === "string") {
      return `${props.style};--acme-rows-before:${vStyle["--acme-rows-before"]};--acme-rows-after:${vStyle["--acme-rows-after"]}`;
    }
    return { ...props.style, ...vStyle };
  };

  return (
    <div
      {...api().getTreeProps()}
      {...rootAttributes(props)}
      ref={(element) => {
        setRoot(element);
        directionRef(element);
      }}
      role="tree"
      aria-label={props.label}
      aria-labelledby={undefined}
      class={classes("acme-tree-view", props.class)}
      style={mergedStyle()}
    >
      <For each={drawn.items()}>
        {(node) => {
          const row = createMemo(() => ({
            node,
            indexPath: collection().getIndexPath(node.id) ?? [],
          }));
          // Strip Zag's freshly allocated `style` object (`{ "--depth": depth }`) so
          // `sameItemProps` keeps cache hits when focus or selection moves elsewhere.
          const item = createItemProps(() => {
            const { style: _style, ...rest } = api().getNodeProps(row());
            return rest;
          });
          const toggle = createItemProps(() => api().getNodeExpandTriggerProps(row()));
          const depth = createMemo(() => api().getNodeState(row()).depth);
          const expanded = createMemo(() => api().getNodeState(row()).expanded);
          return (
            <div
              {...item()}
              style={{ "--depth": String(depth()) }}
              tabindex={item().tabindex}
              role="treeitem"
              onKeyDown={enterTreeBranch}
              aria-label={node.label}
              class="acme-tree-view__item"
            >
              <Show when={node.children?.length} fallback={<span class="acme-tree-view__indent" />}>
                <span
                  {...toggle()}
                  class="acme-tree-view__toggle"
                  title={expanded() ? labels().collapse : labels().expand}
                >
                  <Icon icon={expanded() ? chevronDown : chevronRight} size="sm" />
                </span>
              </Show>
              <Show when={node.icon}>{(name) => <Icon icon={name()} size="sm" />}</Show>
              {node.label}
            </div>
          );
        }}
      </For>
    </div>
  );
}
