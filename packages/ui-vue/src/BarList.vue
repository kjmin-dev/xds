<script setup lang="ts">
import { BAR_LIST_PARTS, type BarListBaseProps, barListRows, rootPart } from "@acme/ui-core";
import { computed, getCurrentInstance } from "vue";
import { useDefaults } from "./defaults.ts";

export type { BarListItem, BarListRow, BarListSize, BarListTone } from "@acme/ui-core";
export type BarListProps = BarListBaseProps;

const props = withDefaults(defineProps<BarListProps>(), {
  showValues: true,
  sort: false,
});
const emit = defineEmits<{
  select: [id: string];
}>();

const defaults = useDefaults("BarList", () => ({ tone: props.tone, size: props.size }), {
  tone: "accent",
  size: "md",
});
const instance = getCurrentInstance();
const interactive = computed(() => Boolean(instance?.vnode.props?.onSelect));
const rows = computed(() => barListRows(props.items, props.max, props.sort));
</script>

<template>
  <ul
    :aria-label="label"
    :data-tone="defaults.tone"
    :data-size="defaults.size"
    :class="rootPart('BarList')"
  >
    <li v-for="row in rows" :key="row.item.id" :class="BAR_LIST_PARTS.row">
      <button
        v-if="interactive"
        type="button"
        :class="BAR_LIST_PARTS.button"
        @click="emit('select', row.item.id)"
      >
        <span
          :class="BAR_LIST_PARTS.bar"
          :style="{ width: `${row.percent}%` }"
          aria-hidden="true"
        />
        <span :class="BAR_LIST_PARTS.content">
          <span :class="BAR_LIST_PARTS.label">{{ row.item.label }}</span>
          <span v-if="showValues" :class="BAR_LIST_PARTS.value">{{ row.displayValue }}</span>
        </span>
      </button>
      <template v-else>
        <span
          :class="BAR_LIST_PARTS.bar"
          :style="{ width: `${row.percent}%` }"
          aria-hidden="true"
        />
        <span :class="BAR_LIST_PARTS.content">
          <span :class="BAR_LIST_PARTS.label">{{ row.item.label }}</span>
          <span v-if="showValues" :class="BAR_LIST_PARTS.value">{{ row.displayValue }}</span>
        </span>
      </template>
    </li>
  </ul>
</template>
