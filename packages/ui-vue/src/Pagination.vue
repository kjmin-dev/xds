<script setup lang="ts">
// Moves through a list split into pages: a step back, the first and the last pages, the page
// shown with an ellipsis for those left out, and a step on. A navigation landmark; the page
// shown is marked as the current page. Without `value` it keeps its own, from `defaultValue`.
import {
  clampPage,
  PAGINATION_PARTS,
  PAGINATION_STEPS,
  type PaginationBaseProps,
  paginationEntries,
  rootPart,
} from "@acme/ui-core";
import { computed } from "vue";
import { useControllable } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

export type PaginationProps = PaginationBaseProps;

// `v-model:value`, written out rather than with defineModel: see useControllable.
const {
  value: given,
  defaultValue,
  count,
  label,
  previousLabel,
  nextLabel,
} = defineProps<PaginationProps>();
const emit = defineEmits<{ "update:value": [value: number] }>();
const { value, set } = useControllable(
  "value",
  () => given,
  () => defaultValue ?? 1,
  (next) => emit("update:value", next),
);
const labels = useLabels();
const page = computed(() => clampPage(value.value ?? 1, count));
const last = computed(() => Math.max(1, Math.floor(count)));
const entries = computed(() => paginationEntries(page.value, count));
const go = (next: number) => {
  if (next !== page.value && next >= 1 && next <= last.value) set(next);
};
</script>

<template>
  <nav :class="rootPart('Pagination')" :aria-label="label ?? labels.pagination">
    <ul :class="PAGINATION_PARTS.list">
      <li>
        <button
          type="button"
          :class="PAGINATION_PARTS.step"
          :aria-label="previousLabel ?? labels.previousPage"
          :aria-disabled="page <= 1 ? true : undefined"
          @click="go(page - 1)"
        >
          <Icon :name="PAGINATION_STEPS.previous" :size="PAGINATION_STEPS.size" />
        </button>
      </li>
      <!-- A gap is known by where it is; a page by its number. -->
      <li v-for="(entry, index) in entries" :key="entry === 'gap' ? `gap-${index}` : entry">
        <span v-if="entry === 'gap'" :class="PAGINATION_PARTS.gap" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          :class="PAGINATION_PARTS.page"
          :aria-current="entry === page ? 'page' : undefined"
          @click="go(entry)"
        >
          {{ entry }}
        </button>
      </li>
      <li>
        <button
          type="button"
          :class="PAGINATION_PARTS.step"
          :aria-label="nextLabel ?? labels.nextPage"
          :aria-disabled="page >= last ? true : undefined"
          @click="go(page + 1)"
        >
          <Icon :name="PAGINATION_STEPS.next" :size="PAGINATION_STEPS.size" />
        </button>
      </li>
    </ul>
  </nav>
</template>
