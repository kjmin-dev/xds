<script setup lang="ts">
import { chevronDown, chevronRight } from "@acme/tokens/icons";
import {
  createItemPropsCache,
  createRowScroller,
  enterTreeBranch,
  isVirtual,
  treeCollection,
  treeOptions,
  treeSelection,
  type TreeNode,
  type TreeViewBaseProps,
  treeViewMachine,
  VIRTUAL_ROW_PROPS_KEPT,
} from "@acme/ui-core";
import * as tree from "@zag-js/tree-view";
import { normalizeProps, useMachine, type PropTypes } from "@zag-js/vue";
import { computed, getCurrentInstance, useId, useTemplateRef, watch } from "vue";
import { useDirection } from "./direction.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import { useVirtualRows } from "./virtual-rows.ts";

export type { TreeNode } from "@acme/ui-core";
export type TreeViewProps = TreeViewBaseProps;
const props = defineProps<TreeViewProps>();
const emit = defineEmits<{
  "update:expanded": [ids: string[]];
  expandedChange: [ids: string[]];
  "update:selected": [ids: string[]];
  selectedChange: [ids: string[]];
}>();
const labels = useLabels();
const instance = getCurrentInstance();
const id = useId();
const collection = computed(() => treeCollection(props.nodes));
const scroller = createRowScroller({ rowHeight: 36 });
const ranges = treeSelection();
const root = useTemplateRef<HTMLDivElement>("root");
const direction = useDirection(root);
const service = useMachine(
  treeViewMachine,
  computed(() => ({
    id,
    ...treeOptions(props, instance?.vnode.props ?? {}),
    dir: direction.value,
    collection: collection.value,
    onExpandedChange: (d: tree.ExpandedChangeDetails<TreeNode>) => {
      emit("update:expanded", d.expandedValue);
      emit("expandedChange", d.expandedValue);
    },
    onSelectionChange: (d: tree.SelectionChangeDetails<TreeNode>) => {
      emit("update:selected", d.selectedValue);
      emit("selectedChange", d.selectedValue);
    },
    onFocusChange: (d: tree.FocusChangeDetails<TreeNode>) => {
      const focused = d.focusedValue;
      if (!focused || !virtual.value) return;
      const index = visibleNodes.value.findIndex((row) => row.node.id === focused);
      if (index < 0) return;
      scroller.reveal({ index });
      queueMicrotask(() => {
        const element = root.value;
        if (!element) return;
        const active = document.activeElement;
        if (active && active !== document.body && !element.contains(active)) return;
        const target = element.querySelector<HTMLElement>(
          `[data-tree-view-node][data-value="${CSS.escape(focused)}"]`,
        );
        if (target && document.activeElement !== target) target.focus({ preventScroll: true });
      });
    },
  })),
);
const api = computed(() => tree.connect<PropTypes, TreeNode>(service, normalizeProps));
const keep = createItemPropsCache(VIRTUAL_ROW_PROPS_KEPT);
const nodeProps = (row: { node: TreeNode; indexPath: number[] }) => {
  const { style: _style, ...rest } = api.value.getNodeProps(row);
  return keep(`item:${row.node.id}`, rest);
};
const toggleProps = (row: { node: TreeNode; indexPath: number[] }) =>
  keep(`toggle:${row.node.id}`, api.value.getNodeExpandTriggerProps(row));
const visibleNodes = computed(() => api.value.getVisibleNodes());
const virtual = computed(() => isVirtual(visibleNodes.value));
const drawn = useVirtualRows(
  scroller,
  () => virtual.value,
  () => visibleNodes.value,
  () => true,
  () => root.value,
  ".acme-tree-view__item",
);

watch(root, (element, _, onCleanup) => {
  if (!element) return;
  onCleanup(
    ranges.follow(element, {
      multiple: () => props.multiple === true,
      selected: () => api.value.selectedValue,
      select: (ids) => api.value.setSelectedValue(ids),
      visibleRows: () =>
        visibleNodes.value.map((row) => ({
          id: row.node.id,
          disabled: Boolean(row.node.disabled),
        })),
      reveal: (nodeId) => {
        const index = visibleNodes.value.findIndex((row) => row.node.id === nodeId);
        if (index >= 0) scroller.reveal({ index });
      },
    }),
  );
});
</script>
<template>
  <div
    ref="root"
    v-bind="api.getTreeProps()"
    role="tree"
    :aria-label="label"
    :aria-labelledby="undefined"
    class="acme-tree-view"
    :style="drawn.style.value"
  >
    <div
      v-for="row in drawn.items.value"
      :key="row.node.id"
      v-memo="[
        nodeProps(row),
        row.node.children?.length ? toggleProps(row) : undefined,
        api.getNodeState(row).depth,
        api.getNodeState(row).expanded,
        row.node.label,
        row.node.icon,
        labels.collapse,
        labels.expand,
      ]"
      v-bind="nodeProps(row)"
      :style="{ '--depth': api.getNodeState(row).depth }"
      role="treeitem"
      @keydown="enterTreeBranch"
      :aria-label="row.node.label"
      class="acme-tree-view__item"
    >
      <span
        v-if="row.node.children?.length"
        v-bind="toggleProps(row)"
        class="acme-tree-view__toggle"
        :title="api.getNodeState(row).expanded ? labels.collapse : labels.expand"
      >
        <Icon
          :icon="api.getNodeState(row).expanded ? chevronDown : chevronRight"
          size="sm"
        /> </span
      ><span v-else class="acme-tree-view__indent" />
      <Icon v-if="row.node.icon" :icon="row.node.icon" size="sm" />{{ row.node.label }}
    </div>
  </div>
</template>
