<script setup lang="ts">
// A list whose rows a person puts in order: by dragging one by its handle, or with the buttons at
// its end, which are what the keyboard and a screen reader use. A disabled row keeps its place.
import { arrowDown, arrowUp, gripVertical } from "@acme/tokens/icons";
import {
  dragSortableRow,
  moveSortableRow,
  nextSortablePlace,
  rootPart,
  SORTABLE_LIST_PARTS,
  type SortableListBaseProps,
  type SortableListItem,
} from "@acme/ui-core";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

export type { SortableListItem } from "@acme/ui-core";
export type SortableListProps = SortableListBaseProps;

const { label, items, disabled, moveUpLabel, moveDownLabel } = defineProps<SortableListProps>();
const emit = defineEmits<{
  /** The ids in their new order, once for each move. */
  reorder: [ids: string[]];
}>();

const labels = useLabels();
const still = (item: SortableListItem) => Boolean(disabled || item.disabled);
const stuck = (index: number, item: SortableListItem, delta: -1 | 1) =>
  still(item) || nextSortablePlace(items, index, delta) === undefined;
const report = (ids: string[]) => emit("reorder", ids);
const drag = (event: PointerEvent, item: SortableListItem) => {
  if (!still(item)) dragSortableRow(event, items, report);
};
const move = (event: MouseEvent, index: number, delta: -1 | 1) =>
  moveSortableRow(event.currentTarget as HTMLElement, items, index, delta, report);
</script>

<template>
  <ul :aria-label="label" :class="rootPart('SortableList')">
    <li
      v-for="(item, index) in items"
      :key="item.id"
      :class="SORTABLE_LIST_PARTS.item"
      :data-value="item.id"
      :data-disabled="still(item) ? 'true' : undefined"
    >
      <span
        aria-hidden="true"
        :class="SORTABLE_LIST_PARTS.handle"
        @pointerdown="drag($event, item)"
      >
        <Icon :icon="gripVertical" size="sm" />
      </span>
      <div :class="SORTABLE_LIST_PARTS.text">
        <span :class="SORTABLE_LIST_PARTS.label">{{ item.label }}</span>
        <span v-if="item.description" :class="SORTABLE_LIST_PARTS.description">
          {{ item.description }}
        </span>
      </div>
      <div :class="SORTABLE_LIST_PARTS.actions">
        <button
          type="button"
          :class="[SORTABLE_LIST_PARTS.moveButton, SORTABLE_LIST_PARTS.moveUp]"
          :aria-label="`${moveUpLabel ?? labels.moveUp} ${item.label}`"
          :disabled="stuck(index, item, -1)"
          @click="move($event, index, -1)"
        >
          <Icon :icon="arrowUp" size="sm" />
        </button>
        <button
          type="button"
          :class="[SORTABLE_LIST_PARTS.moveButton, SORTABLE_LIST_PARTS.moveDown]"
          :aria-label="`${moveDownLabel ?? labels.moveDown} ${item.label}`"
          :disabled="stuck(index, item, 1)"
          @click="move($event, index, 1)"
        >
          <Icon :icon="arrowDown" size="sm" />
        </button>
      </div>
    </li>
  </ul>
</template>
