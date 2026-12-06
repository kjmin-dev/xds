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
    rootAttributes,
    enterTreeBranch,
    treeCollection,
    treeOptions,
    treeSelection,
    createItemPropsCache,
    type TreeNode,
  } from "@acme/ui-core";
  import { normalizeProps, useMachine, type PropTypes } from "@zag-js/svelte";
  import * as tree from "@zag-js/tree-view";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  let props: TreeViewProps = $props();
  const labels = useLabels();
  const id = $props.id();
  const collection = $derived(treeCollection(props.nodes));
  const service = useMachine(tree.machine, () => ({
    id,
    ...treeOptions(props),
    collection,
    onExpandedChange: (d: tree.ExpandedChangeDetails<TreeNode>) =>
      props.onExpandedChange?.(d.expandedValue),
    onSelectionChange: (d: tree.SelectionChangeDetails<TreeNode>) =>
      props.onSelectedChange?.(d.selectedValue),
  }));
  const api = $derived(tree.connect<PropTypes, TreeNode>(service, normalizeProps));
  const keep = createItemPropsCache();
  const ranges = treeSelection();
  const follow = (root: HTMLElement) =>
    ranges.follow(root, {
      multiple: () => props.multiple === true,
      selected: () => api.selectedValue,
      select: (ids) => api.setSelectedValue(ids),
    });
</script>

<div
  {...api.getTreeProps()}
  {...rootAttributes(props)}
  role="tree"
  aria-label={props.label}
  aria-labelledby={undefined}
  class={classes("acme-tree-view", props.class)}
  style={props.style}
  {@attach follow}
>
  {#each api.getVisibleNodes() as row (row.node.id)}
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
