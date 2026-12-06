<script setup lang="ts">
import { chevronDown, chevronRight } from "@acme/tokens/icons";
import {
  enterTreeBranch,
  treeCollection,
  treeOptions,
  treeSelection,
  type TreeNode,
  type TreeViewBaseProps,
} from "@acme/ui-core";
import * as tree from "@zag-js/tree-view";
import { normalizeProps, useMachine, type PropTypes } from "@zag-js/vue";
import { computed, getCurrentInstance, useId, useTemplateRef, watch } from "vue";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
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
const service = useMachine(
  tree.machine,
  computed(() => ({
    id,
    ...treeOptions(props, instance?.vnode.props ?? {}),
    collection: collection.value,
    onExpandedChange: (d: tree.ExpandedChangeDetails<TreeNode>) => {
      emit("update:expanded", d.expandedValue);
      emit("expandedChange", d.expandedValue);
    },
    onSelectionChange: (d: tree.SelectionChangeDetails<TreeNode>) => {
      emit("update:selected", d.selectedValue);
      emit("selectedChange", d.selectedValue);
    },
  })),
);
const api = computed(() => tree.connect<PropTypes, TreeNode>(service, normalizeProps));
const ranges = treeSelection();
const root = useTemplateRef<HTMLDivElement>("root");
watch(root, (element, _, onCleanup) => {
  if (!element) return;
  onCleanup(
    ranges.follow(element, {
      multiple: () => props.multiple === true,
      selected: () => api.value.selectedValue,
      select: (ids) => api.value.setSelectedValue(ids),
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
  >
    <div
      v-for="row in api.getVisibleNodes()"
      :key="row.node.id"
      v-bind="api.getNodeProps(row)"
      role="treeitem"
      @keydown="enterTreeBranch"
      :aria-label="row.node.label"
      class="acme-tree-view__item"
    >
      <span
        v-if="row.node.children?.length"
        v-bind="api.getNodeExpandTriggerProps(row)"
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
