<script setup lang="ts">
import {
  clampColumnWidth,
  columnSort,
  nextSort,
  paginatedTableRows,
  rootPart,
  sortIcon,
  TABLE_PARTS,
  type TableBaseProps,
  type TableSort,
  tableSelectAllState,
  toggleAllTableRows,
  toggleTableRowSelection,
} from "@acme/ui-core";
import { computed, ref } from "vue";
import Checkbox from "./Checkbox.vue";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import Pagination from "./Pagination.vue";

export type { SortDirection, TableColumn, TableRow, TableSort } from "@acme/ui-core";
export type TableProps = TableBaseProps;

const props = withDefaults(defineProps<TableProps>(), {
  stickyHeader: false,
  stickyFirstColumn: false,
  resizableColumns: false,
  selectable: false,
});
const emit = defineEmits<{
  sortChange: [sort: TableSort];
  selectedRowsChange: [ids: string[]];
  pageChange: [page: number];
}>();

const labels = useLabels();
const internalPage = ref(1);
const columnWidths = ref<Record<string, number>>({});

const end = (align: string | undefined) => (align === "end" ? TABLE_PARTS.end : undefined);
const paged = computed(() =>
  paginatedTableRows(props.rows, props.page ?? internalPage.value, props.pageSize, props.totalRows),
);
const visibleRows = computed(() => paged.value.rows);
const selectAll = computed(() => tableSelectAllState(visibleRows.value, props.selectedRows));
const colSpan = computed(() => props.columns.length + (props.selectable ? 1 : 0));
const resolvedResizeLabel = computed(() => props.resizeColumnLabel ?? labels.value.resizeColumn);
const resolvedSelectAllLabel = computed(() => props.selectAllLabel ?? labels.value.selectAll);
const resolvedSelectRowLabel = computed(() => props.selectRowLabel ?? labels.value.selectRow);

const isRowSelected = (id: string) => Boolean(props.selectable && props.selectedRows?.includes(id));

const handlePageChange = (nextPage: number) => {
  if (props.page === undefined) internalPage.value = nextPage;
  emit("pageChange", nextPage);
};

const startResize = (key: string, event: PointerEvent) => {
  const header = (event.currentTarget as HTMLButtonElement | null)?.parentElement;
  if (!header) return;
  event.preventDefault();
  const startX = event.clientX;
  const startWidth = columnWidths.value[key] ?? header.getBoundingClientRect().width;
  const onMove = (moveEvent: PointerEvent) => {
    columnWidths.value = {
      ...columnWidths.value,
      [key]: clampColumnWidth(startWidth + (moveEvent.clientX - startX)),
    };
  };
  const onUp = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
};

const keyResize = (key: string, event: KeyboardEvent) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  const header = (event.currentTarget as HTMLButtonElement | null)?.parentElement;
  const current = columnWidths.value[key] ?? header?.getBoundingClientRect().width ?? 160;
  const delta = event.key === "ArrowRight" ? 16 : -16;
  columnWidths.value = { ...columnWidths.value, [key]: clampColumnWidth(current + delta) };
};
</script>

<template>
  <div
    :class="[
      rootPart('Table'),
      stickyHeader && TABLE_PARTS.stickyHeader,
      stickyFirstColumn && TABLE_PARTS.stickyFirstColumn,
    ]"
  >
    <table :class="TABLE_PARTS.table" :aria-label="label">
      <thead>
        <tr :class="TABLE_PARTS.row">
          <th v-if="selectable" scope="col" :class="[TABLE_PARTS.header, TABLE_PARTS.select]">
            <Checkbox
              :aria-label="resolvedSelectAllLabel"
              :checked="selectAll.checked"
              :indeterminate="selectAll.indeterminate"
              @update:checked="
                emit('selectedRowsChange', toggleAllTableRows(visibleRows, selectedRows))
              "
            />
          </th>
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            :aria-sort="columnSort(sort, column.key)"
            :class="[TABLE_PARTS.header, end(column.align)]"
            :style="
              columnWidths[column.key]
                ? {
                    width: `${columnWidths[column.key]}px`,
                    minWidth: `${columnWidths[column.key]}px`,
                  }
                : undefined
            "
          >
            <button
              v-if="column.sortable"
              type="button"
              :class="TABLE_PARTS.sort"
              @click="emit('sortChange', nextSort(sort, column.key))"
            >
              {{ column.label }}
              <Icon :icon="sortIcon(columnSort(sort, column.key))" size="xs" />
            </button>
            <template v-else>{{ column.label }}</template>
            <button
              v-if="resizableColumns"
              type="button"
              role="separator"
              aria-orientation="vertical"
              :aria-label="`${resolvedResizeLabel}: ${column.label}`"
              :class="TABLE_PARTS.resize"
              @pointerdown="startResize(column.key, $event)"
              @keydown="keyResize(column.key, $event)"
            />
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="visibleRows.length === 0 && empty !== undefined" :class="TABLE_PARTS.row">
          <td :class="TABLE_PARTS.empty" :colspan="colSpan">{{ empty }}</td>
        </tr>
        <template v-else>
          <tr
            v-for="row in visibleRows"
            :key="row.id"
            :aria-selected="selectable ? isRowSelected(row.id) : undefined"
            :class="[TABLE_PARTS.row, isRowSelected(row.id) && TABLE_PARTS.rowSelected]"
          >
            <td v-if="selectable" :class="[TABLE_PARTS.cell, TABLE_PARTS.select]">
              <Checkbox
                :aria-label="`${resolvedSelectRowLabel} ${row.cells[0] ?? row.id}`"
                :checked="isRowSelected(row.id)"
                @update:checked="
                  emit('selectedRowsChange', toggleTableRowSelection(selectedRows, row.id))
                "
              />
            </td>
            <td
              v-for="(column, index) in columns"
              :key="column.key"
              :class="[TABLE_PARTS.cell, end(column.align)]"
            >
              {{ row.cells[index] }}
            </td>
          </tr>
        </template>
      </tbody>
    </table>
    <div v-if="pageSize && pageSize > 0 && paged.pageCount > 1" :class="TABLE_PARTS.footer">
      <Pagination :count="paged.pageCount" :value="paged.page" @update:value="handlePageChange" />
    </div>
  </div>
</template>
