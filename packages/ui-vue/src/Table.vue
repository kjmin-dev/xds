<script setup lang="ts">
import { gripVertical } from "@acme/tokens/icons";
import {
  clampColumnWidth,
  columnGrowth,
  columnSort,
  createRowScroller,
  dragTableColumn,
  expandIcon,
  filterTableRows,
  focusEditedCell,
  groupTableRows,
  hideableTableColumns,
  isVirtualTable,
  keepScrollInReach,
  keepTableGripFocus,
  moveTableColumn,
  nextSort,
  paginatedTableRows,
  pressesTableRow,
  rootPart,
  setTableFilter,
  sortIcon,
  TABLE_PARTS,
  type TableBaseProps,
  type TableCell,
  type TableCellEdit,
  type TableColumn,
  type TableFilter,
  type TableRow,
  type TableSort,
  tableColumnHas,
  tableColumnStyle,
  tableEditKey,
  tableFilterValue,
  tableGripAttributes,
  tableGripKey,
  tablePressColumn,
  tableSelectAllState,
  toggleAllTableRows,
  toggleExpandedRow,
  toggleHiddenColumn,
  toggleTableRowSelection,
  visibleTableColumns,
} from "@acme/ui-core";
import { computed, ref, useTemplateRef, watch } from "vue";
import Checkbox from "./Checkbox.vue";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import Pagination from "./Pagination.vue";
import { useVirtualRows } from "./virtual-rows.ts";

export type {
  SortDirection,
  TableCell,
  TableCellEdit,
  TableColumn,
  TableFilter,
  TableRow,
  TableSort,
} from "@acme/ui-core";
export type TableProps = TableBaseProps & {
  /**
   * Makes each row one to press, with a button named by its first text, and gets its id. A prop
   * rather than an event, since whether there is one decides what is drawn.
   */
  onRowPress?: (id: string) => void;
};

const props = withDefaults(defineProps<TableProps>(), {
  stickyHeader: false,
  stickyFirstColumn: false,
  resizableColumns: false,
  selectable: false,
  expandable: false,
  filterable: false,
  columnToggle: false,
  reorderableColumns: false,
  editable: false,
});
const emit = defineEmits<{
  sortChange: [sort: TableSort];
  selectedRowsChange: [ids: string[]];
  pageChange: [page: number];
  expandedRowsChange: [ids: string[]];
  filtersChange: [filters: TableFilter[]];
  hiddenColumnsChange: [keys: string[]];
  /** The keys of all columns in their new order, once for each move. */
  columnOrderChange: [keys: string[]];
  cellEdit: [edit: TableCellEdit];
}>();
defineSlots<{
  /**
   * Draws the cells of each column that is `custom`. It may hold controls: a press on one does
   * not press the row.
   */
  renderCell?(scope: { cell: TableCell }): unknown;
}>();

const labels = useLabels();
const internalPage = ref(1);
const columnWidths = ref<Record<string, number>>({});
const internalExpandedRows = ref<string[]>([]);
const internalFilters = ref<TableFilter[]>([]);
const internalHiddenColumns = ref<string[]>([]);
const internalColumnOrder = ref<string[]>([]);
const editingCell = ref<{ rowId: string; columnKey: string } | null>(null);
const draftValue = ref("");
// The cell whose text is still to be handed over: a field that goes loses the focus too, after its
// text was taken or given up, or once another cell is open.
let openEdit: { rowId: string; columnKey: string } | null = null;
let editedCell: Element | null = null;

const end = (align: string | undefined) => (align === "end" ? TABLE_PARTS.end : undefined);
const activeExpandedRows = computed(() =>
  props.expandedRows !== undefined ? props.expandedRows : internalExpandedRows.value,
);
const activeFilters = computed(() =>
  props.filters !== undefined ? props.filters : internalFilters.value,
);
const activeHiddenColumns = computed(() =>
  props.hiddenColumns !== undefined ? props.hiddenColumns : internalHiddenColumns.value,
);
const activeColumnOrder = computed(() =>
  props.columnOrder !== undefined ? props.columnOrder : internalColumnOrder.value,
);
const visibleColumns = computed(() =>
  visibleTableColumns(props.columns, activeHiddenColumns.value, activeColumnOrder.value),
);
const pressColumn = computed(() =>
  props.onRowPress ? tablePressColumn(visibleColumns.value, props.editable) : undefined,
);
const hideableColumns = computed(() => hideableTableColumns(props.columns));
const filteredRows = computed(() =>
  filterTableRows(props.rows, props.columns, activeFilters.value),
);
const paged = computed(() =>
  paginatedTableRows(
    filteredRows.value,
    props.page ?? internalPage.value,
    props.pageSize,
    props.totalRows,
  ),
);
const visibleRows = computed(() => paged.value.rows);
const groups = computed(() =>
  props.groupBy ? groupTableRows(visibleRows.value, props.columns, props.groupBy) : [],
);
const isGrouped = computed(() => Boolean(props.groupBy && groups.value.length > 0));
const showFilterRow = computed(() =>
  visibleColumns.value.some(({ column }) => tableColumnHas(column, "filterable", props.filterable)),
);
const selectAll = computed(() => tableSelectAllState(visibleRows.value, props.selectedRows));
const colSpan = computed(() =>
  Math.max(
    1,
    visibleColumns.value.length + (props.selectable ? 1 : 0) + (props.expandable ? 1 : 0),
  ),
);
const virtual = computed(
  () => !isGrouped.value && !props.expandable && isVirtualTable(visibleRows.value),
);
const scroller = createRowScroller({ rowHeight: 40, followAncestor: true });
const body = useTemplateRef<HTMLTableSectionElement>("body");
const frame = useTemplateRef<HTMLDivElement>("frame");
watch(
  frame,
  (element, _, onCleanup) => {
    if (element) onCleanup(keepScrollInReach(element, element.querySelector("table")));
  },
  { flush: "post" },
);
const drawn = useVirtualRows(
  scroller,
  () => virtual.value,
  () => visibleRows.value,
  () => true,
  () => body.value,
  `tr.${TABLE_PARTS.row}`,
);
const resolvedMoveLabel = computed(() => props.moveColumnLabel ?? labels.value.moveColumn);
const resolvedResizeLabel = computed(() => props.resizeColumnLabel ?? labels.value.resizeColumn);
const resolvedSelectAllLabel = computed(() => props.selectAllLabel ?? labels.value.selectAll);
const resolvedSelectRowLabel = computed(() => props.selectRowLabel ?? labels.value.selectRow);
const resolvedExpandRowLabel = computed(() => props.expandRowLabel ?? labels.value.expandRow);
const resolvedCollapseRowLabel = computed(() => props.collapseRowLabel ?? labels.value.collapseRow);
const resolvedFilterColumnLabel = computed(
  () => props.filterColumnLabel ?? labels.value.filterColumn,
);
const resolvedColumnsLabel = computed(() => props.columnsLabel ?? labels.value.columns);
const resolvedEditCellLabel = computed(() => props.editCellLabel ?? labels.value.editCell);

const selectedSet = computed(() => new Set(props.selectedRows));
const expandedSet = computed(() => new Set(activeExpandedRows.value));
const isRowSelected = (id: string) => Boolean(props.selectable && selectedSet.value.has(id));
const rowClasses = (id: string) => [
  TABLE_PARTS.row,
  isRowSelected(id) && TABLE_PARTS.rowSelected,
  pressColumn.value !== undefined && TABLE_PARTS.rowPressable,
];
const handleRowClick = (id: string, event: MouseEvent) => {
  if (pressColumn.value !== undefined && pressesTableRow(event.currentTarget as Element, event))
    props.onRowPress?.(id);
};
const cellOf = (row: TableRow, column: string, index: number): TableCell => ({
  rowId: row.id,
  column,
  value: row.cells[index] ?? "",
});
const isRowExpanded = (id: string) => Boolean(props.expandable && expandedSet.value.has(id));
const isColumnVisible = (key: string) => !activeHiddenColumns.value.includes(key);
const isCellEditing = (rowId: string, column: TableColumn) =>
  tableColumnHas(column, "editable", props.editable) &&
  editingCell.value?.rowId === rowId &&
  editingCell.value?.columnKey === column.key;

const handlePageChange = (nextPage: number) => {
  if (props.page === undefined) internalPage.value = nextPage;
  emit("pageChange", nextPage);
};

const handleToggleExpand = (rowId: string) => {
  const next = toggleExpandedRow(activeExpandedRows.value, rowId);
  if (props.expandedRows === undefined) internalExpandedRows.value = next;
  emit("expandedRowsChange", next);
};

const handleFilterChange = (columnKey: string, event: Event) => {
  const value = (event.target as HTMLInputElement).value;
  const next = setTableFilter(activeFilters.value, columnKey, value);
  if (props.filters === undefined) internalFilters.value = next;
  emit("filtersChange", next);
};

const handleToggleColumn = (columnKey: string) => {
  const next = toggleHiddenColumn(activeHiddenColumns.value, columnKey);
  if (props.hiddenColumns === undefined) internalHiddenColumns.value = next;
  emit("hiddenColumnsChange", next);
};

const handleMoveColumn = (from: number, to: number) => {
  const next = moveTableColumn(
    props.columns,
    activeHiddenColumns.value,
    activeColumnOrder.value,
    from,
    to,
  );
  if (props.columnOrder === undefined) internalColumnOrder.value = next;
  emit("columnOrderChange", next);
};

const keyGrip = (from: number, event: KeyboardEvent) => {
  const to = tableGripKey(event, from, visibleColumns.value.length);
  if (to === undefined) return;
  event.preventDefault();
  if (to === from) return;
  keepTableGripFocus(event.currentTarget as HTMLElement);
  handleMoveColumn(from, to);
};

const focusCellInput = (el: unknown) => {
  if (el instanceof HTMLInputElement && document.activeElement !== el) {
    el.focus();
  }
};

const commitEdit = (rowId: string, columnKey: string, value: string) => {
  if (openEdit?.rowId !== rowId || openEdit.columnKey !== columnKey) return;
  openEdit = null;
  editingCell.value = null;
  emit("cellEdit", { rowId, column: columnKey, value });
};

const startEdit = (rowId: string, columnKey: string, currentValue: string) => {
  // A press leaves the open field first, and a click from a script or a screen reader does not.
  if (openEdit) commitEdit(openEdit.rowId, openEdit.columnKey, draftValue.value);
  openEdit = { rowId, columnKey };
  editingCell.value = { rowId, columnKey };
  draftValue.value = currentValue;
};

const cancelEdit = () => {
  openEdit = null;
  editingCell.value = null;
};

const handleEditKeyDown = (rowId: string, columnKey: string, event: KeyboardEvent) => {
  const action = tableEditKey(event);
  if (!action) return;
  event.preventDefault();
  const field = event.currentTarget as HTMLInputElement;
  editedCell = field.parentElement;
  if (action === "cancel") cancelEdit();
  else commitEdit(rowId, columnKey, field.value);
};

// As the field goes, and not a tick later: a dialog around the table would by then have put the
// focus that was lost with it somewhere else.
watch(
  editingCell,
  (editing) => {
    if (editing) return;
    focusEditedCell(editedCell);
    editedCell = null;
  },
  { flush: "post" },
);

const startResize = (key: string, event: PointerEvent) => {
  const header = (event.currentTarget as HTMLButtonElement | null)?.parentElement;
  if (!header) return;
  event.preventDefault();
  const startX = event.clientX;
  const growth = columnGrowth(header);
  const startWidth = columnWidths.value[key] ?? header.getBoundingClientRect().width;
  const onMove = (moveEvent: PointerEvent) => {
    columnWidths.value = {
      ...columnWidths.value,
      [key]: clampColumnWidth(startWidth + growth * (moveEvent.clientX - startX)),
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
  const step = event.key === "ArrowRight" ? 16 : -16;
  const delta = header ? step * columnGrowth(header) : step;
  columnWidths.value = { ...columnWidths.value, [key]: clampColumnWidth(current + delta) };
};
</script>

<template>
  <div
    ref="frame"
    :class="[
      rootPart('Table'),
      stickyHeader && TABLE_PARTS.stickyHeader,
      stickyFirstColumn && TABLE_PARTS.stickyFirstColumn,
    ]"
  >
    <div
      v-if="columnToggle"
      :class="TABLE_PARTS.toolbar"
      role="group"
      :aria-label="resolvedColumnsLabel"
    >
      <span :class="TABLE_PARTS.toolbarLabel">{{ resolvedColumnsLabel }}</span>
      <button
        v-for="column in hideableColumns"
        :key="column.key"
        type="button"
        :class="TABLE_PARTS.columnToggle"
        :aria-pressed="isColumnVisible(column.key)"
        @click="handleToggleColumn(column.key)"
      >
        {{ column.label }}
      </button>
    </div>
    <table
      :class="TABLE_PARTS.table"
      :aria-label="label"
      :aria-rowcount="virtual ? visibleRows.length + 1 : undefined"
    >
      <thead>
        <tr :class="TABLE_PARTS.row">
          <th
            v-if="expandable"
            scope="col"
            :class="[TABLE_PARTS.header, TABLE_PARTS.expand]"
            :aria-label="resolvedExpandRowLabel"
          />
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
            v-for="({ column }, at) in visibleColumns"
            :key="column.key"
            scope="col"
            :aria-sort="columnSort(sort, column.key)"
            :aria-label="reorderableColumns || resizableColumns ? column.label : undefined"
            :class="[TABLE_PARTS.header, end(column.align)]"
            :style="tableColumnStyle(column, columnWidths[column.key])"
          >
            <button
              v-if="reorderableColumns"
              type="button"
              v-bind="tableGripAttributes(resolvedMoveLabel, column, at, visibleColumns.length)"
              :class="TABLE_PARTS.grip"
              @pointerdown="dragTableColumn($event, (to) => handleMoveColumn(at, to))"
              @keydown="keyGrip(at, $event)"
            >
              <Icon :icon="gripVertical" size="xs" />
            </button>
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
        <tr v-if="showFilterRow" :class="TABLE_PARTS.filterRow">
          <td v-if="expandable" :class="[TABLE_PARTS.filterCell, TABLE_PARTS.expand]" />
          <td v-if="selectable" :class="[TABLE_PARTS.filterCell, TABLE_PARTS.select]" />
          <td
            v-for="{ column } in visibleColumns"
            :key="column.key"
            :class="TABLE_PARTS.filterCell"
          >
            <input
              v-if="tableColumnHas(column, 'filterable', filterable)"
              type="text"
              :class="TABLE_PARTS.filterInput"
              :aria-label="`${resolvedFilterColumnLabel}: ${column.label}`"
              :placeholder="column.label"
              :value="tableFilterValue(activeFilters, column.key)"
              @input="handleFilterChange(column.key, $event)"
            />
          </td>
        </tr>
      </thead>
      <tbody ref="body">
        <tr v-if="visibleRows.length === 0 && empty !== undefined" :class="TABLE_PARTS.row">
          <td :class="TABLE_PARTS.empty" :colspan="colSpan">{{ empty }}</td>
        </tr>
        <template v-else-if="isGrouped">
          <template v-for="group in groups" :key="group.key">
            <tr :class="TABLE_PARTS.groupRow">
              <td :class="TABLE_PARTS.groupCell" :colspan="colSpan">
                {{ group.key }} ({{ group.rows.length }})
              </td>
            </tr>
            <template v-for="row in group.rows" :key="row.id">
              <tr
                :aria-selected="selectable ? isRowSelected(row.id) : undefined"
                :class="rowClasses(row.id)"
                @click="handleRowClick(row.id, $event)"
              >
                <td v-if="expandable" :class="[TABLE_PARTS.cell, TABLE_PARTS.expand]">
                  <button
                    v-if="row.details !== undefined"
                    type="button"
                    :class="TABLE_PARTS.expandBtn"
                    :aria-expanded="isRowExpanded(row.id)"
                    :aria-label="`${isRowExpanded(row.id) ? resolvedCollapseRowLabel : resolvedExpandRowLabel}: ${row.cells[0] ?? row.id}`"
                    @click="handleToggleExpand(row.id)"
                  >
                    <Icon :icon="expandIcon(isRowExpanded(row.id))" size="xs" />
                  </button>
                </td>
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
                  v-for="{ column, index } in visibleColumns"
                  :key="column.key"
                  :class="[TABLE_PARTS.cell, end(column.align)]"
                >
                  <input
                    v-if="isCellEditing(row.id, column)"
                    :ref="focusCellInput"
                    type="text"
                    :class="TABLE_PARTS.cellInput"
                    data-uses-escape=""
                    :aria-label="`${resolvedEditCellLabel}: ${column.label}, ${row.cells[0] ?? row.id}`"
                    :value="draftValue"
                    @input="draftValue = ($event.target as HTMLInputElement).value"
                    @keydown="handleEditKeyDown(row.id, column.key, $event)"
                    @blur="
                      commitEdit(row.id, column.key, ($event.target as HTMLInputElement).value)
                    "
                  />
                  <button
                    v-else-if="tableColumnHas(column, 'editable', editable)"
                    type="button"
                    :class="TABLE_PARTS.cellBtn"
                    :aria-label="`${resolvedEditCellLabel}: ${column.label}, ${row.cells[index] ?? ''}`"
                    @click="startEdit(row.id, column.key, row.cells[index] ?? '')"
                  >
                    {{ row.cells[index] ?? "" }}
                  </button>
                  <button
                    v-else-if="column.key === pressColumn"
                    type="button"
                    :class="TABLE_PARTS.rowBtn"
                    @click="onRowPress?.(row.id)"
                  >
                    <slot
                      v-if="column.custom"
                      name="renderCell"
                      :cell="cellOf(row, column.key, index)"
                    >
                      {{ row.cells[index] }}
                    </slot>
                    <template v-else>{{ row.cells[index] }}</template>
                  </button>
                  <slot
                    v-else-if="column.custom"
                    name="renderCell"
                    :cell="cellOf(row, column.key, index)"
                  >
                    {{ row.cells[index] }}
                  </slot>
                  <template v-else>{{ row.cells[index] }}</template>
                </td>
              </tr>
              <tr
                v-if="isRowExpanded(row.id) && row.details !== undefined"
                :class="TABLE_PARTS.detailRow"
              >
                <td :class="TABLE_PARTS.detailCell" :colspan="colSpan">{{ row.details }}</td>
              </tr>
            </template>
          </template>
        </template>
        <template v-else>
          <tr
            v-if="virtual && drawn.before.value > 0"
            aria-hidden="true"
            class="acme-table__spacer"
          >
            <td :colspan="colSpan" :style="{ height: `${drawn.before.value}px` }" />
          </tr>
          <template v-for="(row, rowIndex) in drawn.items.value" :key="row.id">
            <tr
              :aria-rowindex="virtual ? drawn.start.value + rowIndex + 2 : undefined"
              :aria-selected="selectable ? isRowSelected(row.id) : undefined"
              :class="rowClasses(row.id)"
              @click="handleRowClick(row.id, $event)"
            >
              <td v-if="expandable" :class="[TABLE_PARTS.cell, TABLE_PARTS.expand]">
                <button
                  v-if="row.details !== undefined"
                  type="button"
                  :class="TABLE_PARTS.expandBtn"
                  :aria-expanded="isRowExpanded(row.id)"
                  :aria-label="`${isRowExpanded(row.id) ? resolvedCollapseRowLabel : resolvedExpandRowLabel}: ${row.cells[0] ?? row.id}`"
                  @click="handleToggleExpand(row.id)"
                >
                  <Icon :icon="expandIcon(isRowExpanded(row.id))" size="xs" />
                </button>
              </td>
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
                v-for="{ column, index } in visibleColumns"
                :key="column.key"
                :class="[TABLE_PARTS.cell, end(column.align)]"
              >
                <input
                  v-if="isCellEditing(row.id, column)"
                  :ref="focusCellInput"
                  type="text"
                  :class="TABLE_PARTS.cellInput"
                  data-uses-escape=""
                  :aria-label="`${resolvedEditCellLabel}: ${column.label}, ${row.cells[0] ?? row.id}`"
                  :value="draftValue"
                  @input="draftValue = ($event.target as HTMLInputElement).value"
                  @keydown="handleEditKeyDown(row.id, column.key, $event)"
                  @blur="commitEdit(row.id, column.key, ($event.target as HTMLInputElement).value)"
                />
                <button
                  v-else-if="tableColumnHas(column, 'editable', editable)"
                  type="button"
                  :class="TABLE_PARTS.cellBtn"
                  :aria-label="`${resolvedEditCellLabel}: ${column.label}, ${row.cells[index] ?? ''}`"
                  @click="startEdit(row.id, column.key, row.cells[index] ?? '')"
                >
                  {{ row.cells[index] ?? "" }}
                </button>
                <button
                  v-else-if="column.key === pressColumn"
                  type="button"
                  :class="TABLE_PARTS.rowBtn"
                  @click="onRowPress?.(row.id)"
                >
                  <slot
                    v-if="column.custom"
                    name="renderCell"
                    :cell="cellOf(row, column.key, index)"
                  >
                    {{ row.cells[index] }}
                  </slot>
                  <template v-else>{{ row.cells[index] }}</template>
                </button>
                <slot
                  v-else-if="column.custom"
                  name="renderCell"
                  :cell="cellOf(row, column.key, index)"
                >
                  {{ row.cells[index] }}
                </slot>
                <template v-else>{{ row.cells[index] }}</template>
              </td>
            </tr>
            <tr
              v-if="isRowExpanded(row.id) && row.details !== undefined"
              :class="TABLE_PARTS.detailRow"
            >
              <td :class="TABLE_PARTS.detailCell" :colspan="colSpan">{{ row.details }}</td>
            </tr>
          </template>
          <tr v-if="virtual && drawn.after.value > 0" aria-hidden="true" class="acme-table__spacer">
            <td :colspan="colSpan" :style="{ height: `${drawn.after.value}px` }" />
          </tr>
        </template>
      </tbody>
    </table>
    <div v-if="pageSize && pageSize > 0 && paged.pageCount > 1" :class="TABLE_PARTS.footer">
      <Pagination :count="paged.pageCount" :value="paged.page" @update:value="handlePageChange" />
    </div>
  </div>
</template>
