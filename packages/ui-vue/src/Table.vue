<script setup lang="ts">
// Rows of data under a row of column headers, to read and compare across. The header of a
// sortable column is a button that asks for the rows sorted by it (`sortChange`), ascending first
// and then the other way, and the header they are sorted by says so with `aria-sort` and an
// arrow. The rows are shown in the order given. Where the columns do not fit, the table scrolls
// sideways.
import {
  columnSort,
  nextSort,
  rootPart,
  sortIcon,
  TABLE_PARTS,
  type TableBaseProps,
  type TableSort,
} from "@acme/ui-core";
import Icon from "./Icon.vue";

export type { SortDirection, TableColumn, TableRow, TableSort } from "@acme/ui-core";

export type TableProps = TableBaseProps;

const { label, columns, rows, sort, empty } = defineProps<TableProps>();
const emit = defineEmits<{
  /** The sort a press on a sortable column's header asks for; the app sorts the rows. */
  sortChange: [sort: TableSort];
}>();
const end = (align: string | undefined) => (align === "end" ? TABLE_PARTS.end : undefined);
</script>

<template>
  <div :class="rootPart('Table')">
    <table :class="TABLE_PARTS.table" :aria-label="label">
      <thead>
        <tr :class="TABLE_PARTS.row">
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            :aria-sort="columnSort(sort, column.key)"
            :class="[TABLE_PARTS.header, end(column.align)]"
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
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="rows.length === 0 && empty !== undefined" :class="TABLE_PARTS.row">
          <td :class="TABLE_PARTS.empty" :colspan="columns.length">{{ empty }}</td>
        </tr>
        <template v-else>
          <tr v-for="row in rows" :key="row.id" :class="TABLE_PARTS.row">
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
  </div>
</template>
