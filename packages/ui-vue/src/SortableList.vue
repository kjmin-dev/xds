<script setup lang="ts">
import { arrowDown, arrowUp } from "@acme/tokens/icons";
import {
  reorderSortableIds,
  rootPart,
  SORTABLE_LIST_PARTS,
  type SortableListBaseProps,
} from "@acme/ui-core";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

export type { SortableListItem } from "@acme/ui-core";
export type SortableListProps = SortableListBaseProps;

const props = withDefaults(defineProps<SortableListProps>(), {
  disabled: false,
  moveUpLabel: undefined,
  moveDownLabel: undefined,
});
const emit = defineEmits<{
  reorder: [ids: string[]];
}>();

const labels = useLabels();

const move = (from: number, to: number) => {
  emit("reorder", reorderSortableIds(props.items, from, to));
};
</script>

<template>
  <ul :aria-label="label" :class="rootPart('SortableList')">
    <li
      v-for="(item, index) in items"
      :key="item.id"
      :class="SORTABLE_LIST_PARTS.item"
      :data-disabled="disabled || item.disabled ? 'true' : undefined"
    >
      <div :class="SORTABLE_LIST_PARTS.text">
        <span :class="SORTABLE_LIST_PARTS.label">{{ item.label }}</span>
        <span v-if="item.description" :class="SORTABLE_LIST_PARTS.description">
          {{ item.description }}
        </span>
      </div>
      <div :class="SORTABLE_LIST_PARTS.actions">
        <button
          type="button"
          :class="SORTABLE_LIST_PARTS.moveButton"
          :aria-label="`${moveUpLabel ?? labels.moveUp} ${item.label}`"
          :disabled="disabled || item.disabled || index === 0"
          @click="move(index, index - 1)"
        >
          <Icon :icon="arrowUp" size="sm" />
        </button>
        <button
          type="button"
          :class="SORTABLE_LIST_PARTS.moveButton"
          :aria-label="`${moveDownLabel ?? labels.moveDown} ${item.label}`"
          :disabled="disabled || item.disabled || index === items.length - 1"
          @click="move(index, index + 1)"
        >
          <Icon :icon="arrowDown" size="sm" />
        </button>
      </div>
    </li>
  </ul>
</template>
