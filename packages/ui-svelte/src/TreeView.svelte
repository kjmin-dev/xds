<script module lang="ts">
  import type { TreeViewBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";
  export type { TreeNode } from "@acme/ui-core";
  export type TreeViewProps = TreeViewBaseProps &
    RootProps & {
      onExpandedChange?: (ids: string[]) => void;
      onSelectedChange?: (ids: string[]) => void;
    };
</script>

<script lang="ts">
  import { chevronDown, chevronRight } from "@acme/tokens/icons";
  import {
    classes,
    createItemPropsCache,
    createRowScroller,
    enterTreeBranch,
    isVirtual,
    rootAttributes,
    treeCollection,
    treeOptions,
    treeSelection,
    type TreeNode,
    treeViewMachine,
    VIRTUAL_ROW_PROPS_KEPT,
  } from "@acme/ui-core";
  import { normalizeProps, useMachine, type PropTypes } from "@zag-js/svelte";
  import * as tree from "@zag-js/tree-view";
  import { createDirection } from "./direction.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import { createVirtualRows } from "./virtual-rows.svelte.ts";

  let props: TreeViewProps = $props();
  const labels = useLabels();
  const id = $props.id();
  const collection = $derived(treeCollection(props.nodes));
  const scroller = createRowScroller({ rowHeight: 36 });
  let rootEl = $state<HTMLDivElement>();
  const direction = createDirection();
  const service = useMachine(treeViewMachine, () => ({
    id,
    ...treeOptions(props),
    dir: direction.current,
    collection,
    onExpandedChange: (d: tree.ExpandedChangeDetails<TreeNode>) =>
      props.onExpandedChange?.(d.expandedValue),
    onSelectionChange: (d: tree.SelectionChangeDetails<TreeNode>) =>
      props.onSelectedChange?.(d.selectedValue),
    onFocusChange: (d: tree.FocusChangeDetails<TreeNode>) => {
      const focused = d.focusedValue;
      if (!focused || !virtual) return;
      const index = visibleNodes.findIndex((row) => row.node.id === focused);
      if (index < 0) return;
      scroller.reveal({ index });
      queueMicrotask(() => {
        if (!rootEl) return;
        const active = document.activeElement;
        if (active && active !== document.body && !rootEl.contains(active)) return;
        const target = rootEl.querySelector<HTMLElement>(
          `[data-tree-view-node][data-value="${CSS.escape(focused)}"]`,
        );
        if (target && document.activeElement !== target) target.focus({ preventScroll: true });
      });
    },
  }));
  const api = $derived(tree.connect<PropTypes, TreeNode>(service, normalizeProps));
  const visibleNodes = $derived(api.getVisibleNodes());
  const virtual = $derived(isVirtual(visibleNodes));
  const drawn = createVirtualRows(
    scroller,
    () => virtual,
    () => visibleNodes,
    () => true,
    () => rootEl,
    ".acme-tree-view__item",
  );
  const keep = createItemPropsCache(VIRTUAL_ROW_PROPS_KEPT);
  const ranges = treeSelection();
  const follow = (root: HTMLElement) =>
    ranges.follow(root, {
      multiple: () => props.multiple === true,
      selected: () => api.selectedValue,
      select: (ids) => api.setSelectedValue(ids),
      visibleRows: () =>
        visibleNodes.map((row) => ({
          id: row.node.id,
          disabled: Boolean(row.node.disabled),
        })),
      reveal: (nodeId) => {
        const index = visibleNodes.findIndex((row) => row.node.id === nodeId);
        if (index >= 0) scroller.reveal({ index });
      },
    });

  const mergedStyle = $derived.by(() => {
    if (!drawn.style) return props.style;
    const vars = `--acme-rows-before:${drawn.style["--acme-rows-before"]};--acme-rows-after:${drawn.style["--acme-rows-after"]}`;
    return props.style ? `${props.style};${vars}` : vars;
  });
</script>

<div
  bind:this={rootEl}
  {@attach direction.track}
  {...api.getTreeProps()}
  {...rootAttributes(props)}
  role="tree"
  aria-label={props.label}
  aria-labelledby={undefined}
  class={classes("acme-tree-view", props.class)}
  style={mergedStyle}
  {@attach follow}
>
  {#each drawn.items as row (row.node.id)}
    {@const expanded = api.getNodeState(row).expanded}
    <div
      {...keep("node:" + row.node.id, api.getNodeProps(row))}
      role="treeitem"
      onkeydown={enterTreeBranch}
      aria-label={row.node.label}
      class="acme-tree-view__item"
    >
      {#if row.node.children?.length}
        <span
          {...keep("toggle:" + row.node.id, api.getNodeExpandTriggerProps(row))}
          class="acme-tree-view__toggle"
          title={expanded ? labels().collapse : labels().expand}
          ><Icon icon={expanded ? chevronDown : chevronRight} size="sm" /></span
        >
      {:else}<span class="acme-tree-view__indent"></span>{/if}
      {#if row.node.icon}<Icon icon={row.node.icon} size="sm" />{/if}{row.node.label}
    </div>
  {/each}
</div>
