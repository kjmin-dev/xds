import { chevronDown, chevronRight } from "@acme/tokens/icons";
import {
  classes,
  enterTreeBranch,
  treeCollection,
  treeOptions,
  treeSelection,
  type TreeNode,
  type TreeViewBaseProps,
} from "@acme/ui-core";
import { normalizeProps, useMachine, type PropTypes } from "@zag-js/solid";
import * as tree from "@zag-js/tree-view";
import { createEffect, createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { createItemProps } from "./rows.ts";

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
  const service = useMachine(tree.machine, () => ({
    id,
    ...treeOptions(props),
    collection: collection(),
    onExpandedChange: (details: tree.ExpandedChangeDetails<TreeNode>) =>
      props.onExpandedChange?.(details.expandedValue),
    onSelectionChange: (details: tree.SelectionChangeDetails<TreeNode>) =>
      props.onSelectedChange?.(details.selectedValue),
  }));
  const api = createMemo(() => tree.connect<PropTypes, TreeNode>(service, normalizeProps));
  const rows = createMemo(() =>
    api()
      .getVisibleNodes()
      .map((row) => row.node),
  );
  const ranges = treeSelection();
  const [root, setRoot] = createSignal<HTMLDivElement>();
  createEffect(root, (element) =>
    element
      ? ranges.follow(element, {
          multiple: () => props.multiple === true,
          selected: () => api().selectedValue,
          select: (ids) => api().setSelectedValue(ids),
        })
      : undefined,
  );
  return (
    <div
      {...api().getTreeProps()}
      {...rootAttributes(props)}
      ref={setRoot}
      role="tree"
      aria-label={props.label}
      aria-labelledby={undefined}
      class={classes("acme-tree-view", props.class)}
      style={props.style}
    >
      <For each={rows()}>
        {(node) => {
          const row = () => ({ node, indexPath: collection().getIndexPath(node.id) ?? [] });
          const item = createItemProps(() => api().getNodeProps(row()));
          const toggle = createItemProps(() => api().getNodeExpandTriggerProps(row()));
          const expanded = createMemo(() => api().getNodeState(row()).expanded);
          return (
            <div
              {...item()}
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
