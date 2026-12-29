import { gripVertical } from "@acme/tokens/icons";
import {
  clampColumnWidth,
  columnGrowth,
  classes,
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
  type TableFilter,
  type TableRow,
  type TableRowGroup,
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
  type VisibleTableColumn,
  visibleTableColumns,
} from "@acme/ui-core";
import { createEffect, createMemo, createSignal, type Element, flush, For, Show } from "solid-js";
import { Checkbox } from "./Checkbox.tsx";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Pagination } from "./Pagination.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { createVirtualRows } from "./virtual-rows.ts";

export type {
  SortDirection,
  TableCell,
  TableCellEdit,
  TableColumn,
  TableFilter,
  TableRow,
  TableSort,
} from "@acme/ui-core";

export type TableProps = TableBaseProps &
  RootProps & {
    onSortChange?: (sort: TableSort) => void;
    onSelectedRowsChange?: (ids: string[]) => void;
    onPageChange?: (page: number) => void;
    onExpandedRowsChange?: (ids: string[]) => void;
    onFiltersChange?: (filters: TableFilter[]) => void;
    onHiddenColumnsChange?: (keys: string[]) => void;
    /** Called with the keys of all columns in their new order, once for each move. */
    onColumnOrderChange?: (keys: string[]) => void;
    onCellEdit?: (edit: TableCellEdit) => void;
    /**
     * Draws the cells of each column that is `custom`. It may hold controls: a press on one does
     * not press the row.
     */
    renderCell?: (cell: TableCell) => Element;
    /** Makes each row one to press, with a button named by its first text, and gets its id. */
    onRowPress?: (id: string) => void;
  };

const ROOT = rootPart("Table");
const TABLE_ROW_SELECTOR = `tr.${TABLE_PARTS.row}`;

// What the lists are keyed by: an app may give new objects for the same rows and columns, which
// then keep their elements, and with them the focus and the field of a cell being edited.
const rowKey = (row: TableRow) => row.id;
const groupKey = (group: TableRowGroup) => group.key;
const columnKey = ({ column }: VisibleTableColumn) => column.key;

export function Table(props: TableProps) {
  const labels = useLabels();
  const [internalPage, setInternalPage] = createSignal(1);
  const [columnWidths, setColumnWidths] = createSignal<Record<string, number>>({});
  const [internalExpandedRows, setInternalExpandedRows] = createSignal<string[]>([]);
  const [internalFilters, setInternalFilters] = createSignal<TableFilter[]>([]);
  const [internalHiddenColumns, setInternalHiddenColumns] = createSignal<string[]>([]);
  const [internalColumnOrder, setInternalColumnOrder] = createSignal<string[]>([]);
  const [editingCell, setEditingCell] = createSignal<{ rowId: string; columnKey: string } | null>(
    null,
  );
  const [draftValue, setDraftValue] = createSignal("");
  // The cell whose text is still to be handed over: a field that goes loses the focus too, after
  // its text was taken or given up, or once another cell is open.
  let openEdit: { rowId: string; columnKey: string } | null = null;

  const end = (align: string | undefined) => align === "end" && TABLE_PARTS.end;
  const activeExpandedRows = () =>
    props.expandedRows !== undefined ? props.expandedRows : internalExpandedRows();
  const activeFilters = () => (props.filters !== undefined ? props.filters : internalFilters());
  const activeHiddenColumns = () =>
    props.hiddenColumns !== undefined ? props.hiddenColumns : internalHiddenColumns();

  const activeColumnOrder = () =>
    props.columnOrder !== undefined ? props.columnOrder : internalColumnOrder();

  const visibleColumns = createMemo(() =>
    visibleTableColumns(props.columns, activeHiddenColumns(), activeColumnOrder()),
  );
  const pressColumn = createMemo(() =>
    props.onRowPress ? tablePressColumn(visibleColumns(), props.editable) : undefined,
  );
  const hideableColumns = createMemo(() => hideableTableColumns(props.columns));
  const hiddenColumnSet = createMemo(() => new Set(activeHiddenColumns()));
  const filteredRows = createMemo(() =>
    filterTableRows(props.rows, props.columns, activeFilters()),
  );
  const paged = createMemo(() =>
    paginatedTableRows(
      filteredRows(),
      props.page ?? internalPage(),
      props.pageSize,
      props.totalRows,
    ),
  );
  const visibleRows = createMemo(() => paged().rows);
  const groups = createMemo(() =>
    props.groupBy ? groupTableRows(visibleRows(), props.columns, props.groupBy) : [],
  );
  const isGrouped = createMemo(() => Boolean(props.groupBy && groups().length > 0));
  const showFilterRow = createMemo(() =>
    visibleColumns().some(({ column }) => tableColumnHas(column, "filterable", props.filterable)),
  );
  const selectAll = createMemo(() => tableSelectAllState(visibleRows(), props.selectedRows));
  const colSpan = createMemo(() =>
    Math.max(1, visibleColumns().length + (props.selectable ? 1 : 0) + (props.expandable ? 1 : 0)),
  );
  const virtual = createMemo(
    () => !isGrouped() && !props.expandable && isVirtualTable(visibleRows()),
  );
  const selectedSet = createMemo(() => new Set(props.selectedRows));
  const expandedSet = createMemo(() => new Set(activeExpandedRows()));
  const scroller = createRowScroller({ rowHeight: 40, followAncestor: true });
  let body: HTMLTableSectionElement | undefined;
  const [frame, setFrame] = createSignal<HTMLDivElement>();
  createEffect(frame, (element) =>
    element ? keepScrollInReach(element, element.querySelector("table")) : undefined,
  );
  const drawn = createVirtualRows(
    scroller,
    virtual,
    visibleRows,
    () => true,
    () => body,
    TABLE_ROW_SELECTOR,
  );
  const resizeLabel = () => props.resizeColumnLabel ?? labels().resizeColumn;
  const selectAllLabel = () => props.selectAllLabel ?? labels().selectAll;
  const selectRowLabel = () => props.selectRowLabel ?? labels().selectRow;
  const expandRowLabel = () => props.expandRowLabel ?? labels().expandRow;
  const collapseRowLabel = () => props.collapseRowLabel ?? labels().collapseRow;
  const filterColumnLabel = () => props.filterColumnLabel ?? labels().filterColumn;
  const columnsLabel = () => props.columnsLabel ?? labels().columns;
  const moveColumnLabel = () => props.moveColumnLabel ?? labels().moveColumn;
  const editCellLabel = () => props.editCellLabel ?? labels().editCell;

  const handlePageChange = (nextPage: number) => {
    if (props.page === undefined) setInternalPage(nextPage);
    props.onPageChange?.(nextPage);
  };

  const handleToggleExpand = (rowId: string) => {
    const next = toggleExpandedRow(activeExpandedRows(), rowId);
    if (props.expandedRows === undefined) setInternalExpandedRows(next);
    props.onExpandedRowsChange?.(next);
  };

  const handleFilterChange = (columnKey: string, value: string) => {
    const next = setTableFilter(activeFilters(), columnKey, value);
    if (props.filters === undefined) setInternalFilters(next);
    props.onFiltersChange?.(next);
  };

  const handleToggleColumn = (columnKey: string) => {
    const next = toggleHiddenColumn(activeHiddenColumns(), columnKey);
    if (props.hiddenColumns === undefined) setInternalHiddenColumns(next);
    props.onHiddenColumnsChange?.(next);
  };

  const handleMoveColumn = (key: string, to: number) => {
    const from = visibleColumns().findIndex(({ column }) => column.key === key);
    const order = activeColumnOrder();
    const next = moveTableColumn(props.columns, activeHiddenColumns(), order, from, to);
    if (props.columnOrder === undefined) setInternalColumnOrder(next);
    props.onColumnOrderChange?.(next);
  };

  const keyGrip = (key: string, event: KeyboardEvent & { currentTarget: HTMLButtonElement }) => {
    const from = visibleColumns().findIndex(({ column }) => column.key === key);
    const to = tableGripKey(event, from, visibleColumns().length);
    if (to === undefined) return;
    event.preventDefault();
    if (to === from) return;
    keepTableGripFocus(event.currentTarget);
    handleMoveColumn(key, to);
  };

  const commitEdit = (rowId: string, columnKey: string, value: string) => {
    if (openEdit?.rowId !== rowId || openEdit.columnKey !== columnKey) return;
    openEdit = null;
    setEditingCell(null);
    props.onCellEdit?.({ rowId, column: columnKey, value });
  };

  const startEdit = (rowId: string, columnKey: string, currentValue: string) => {
    // A press leaves the open field first, and a click from a script or a screen reader does not.
    if (openEdit) commitEdit(openEdit.rowId, openEdit.columnKey, draftValue());
    openEdit = { rowId, columnKey };
    setEditingCell({ rowId, columnKey });
    setDraftValue(currentValue);
  };

  const cancelEdit = () => {
    openEdit = null;
    setEditingCell(null);
  };

  const handleEditKey = (
    rowId: string,
    columnKey: string,
    event: KeyboardEvent & { currentTarget: HTMLInputElement },
  ) => {
    const action = tableEditKey(event);
    if (!action) return;
    event.preventDefault();
    const { value, parentElement: cell } = event.currentTarget;
    if (action === "cancel") cancelEdit();
    else commitEdit(rowId, columnKey, value);
    flush();
    focusEditedCell(cell);
  };

  const startResize = (key: string, event: PointerEvent & { currentTarget: HTMLButtonElement }) => {
    const header = event.currentTarget.parentElement;
    if (!header) return;
    event.preventDefault();
    const startX = event.clientX;
    const growth = columnGrowth(header);
    const startWidth = columnWidths()[key] ?? header.getBoundingClientRect().width;
    const onMove = (moveEvent: PointerEvent) => {
      const next = clampColumnWidth(startWidth + growth * (moveEvent.clientX - startX));
      setColumnWidths((prev) => ({ ...prev, [key]: next }));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const keyResize = (key: string, event: KeyboardEvent & { currentTarget: HTMLButtonElement }) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const header = event.currentTarget.parentElement;
    const current = columnWidths()[key] ?? header?.getBoundingClientRect().width ?? 160;
    const step = event.key === "ArrowRight" ? 16 : -16;
    const delta = header ? step * columnGrowth(header) : step;
    setColumnWidths((prev) => ({ ...prev, [key]: clampColumnWidth(current + delta) }));
  };

  const renderDataRow = (
    row: () => TableRow,
    rowIndex: () => number,
    isVirtualRow: () => boolean,
  ) => {
    const isSelected = createMemo(() => Boolean(props.selectable && selectedSet().has(row().id)));
    const isExpanded = createMemo(() => Boolean(props.expandable && expandedSet().has(row().id)));
    return (
      <>
        <tr
          aria-rowindex={isVirtualRow() ? drawn.start() + rowIndex() + 2 : undefined}
          aria-selected={props.selectable ? (isSelected() ? "true" : "false") : undefined}
          class={classes(
            TABLE_PARTS.row,
            isSelected() && TABLE_PARTS.rowSelected,
            pressColumn() !== undefined && TABLE_PARTS.rowPressable,
          )}
          onClick={(event) => {
            if (pressColumn() !== undefined && pressesTableRow(event.currentTarget, event))
              props.onRowPress?.(row().id);
          }}
        >
          <Show when={props.expandable}>
            <td class={classes(TABLE_PARTS.cell, TABLE_PARTS.expand)}>
              <Show when={row().details !== undefined}>
                <button
                  type="button"
                  class={TABLE_PARTS.expandBtn}
                  aria-expanded={isExpanded() ? "true" : "false"}
                  aria-label={`${isExpanded() ? collapseRowLabel() : expandRowLabel()}: ${row().cells[0] ?? row().id}`}
                  onClick={() => handleToggleExpand(row().id)}
                >
                  <Icon icon={expandIcon(isExpanded())} size="xs" />
                </button>
              </Show>
            </td>
          </Show>
          <Show when={props.selectable}>
            <td class={classes(TABLE_PARTS.cell, TABLE_PARTS.select)}>
              <Checkbox
                aria-label={`${selectRowLabel()} ${row().cells[0] ?? row().id}`}
                checked={isSelected()}
                onChange={() =>
                  props.onSelectedRowsChange?.(
                    toggleTableRowSelection(props.selectedRows, row().id),
                  )
                }
              />
            </td>
          </Show>
          <For each={visibleColumns()} keyed={columnKey}>
            {(entry) => {
              const cellValue = () => row().cells[entry().index] ?? "";
              const isEditable = () => tableColumnHas(entry().column, "editable", props.editable);
              const isEditing = () =>
                isEditable() &&
                editingCell()?.rowId === row().id &&
                editingCell()?.columnKey === entry().column.key;
              const isDrawn = () => Boolean(entry().column.custom && props.renderCell);
              const content = () => (
                <Show when={isDrawn()} fallback={row().cells[entry().index]}>
                  {props.renderCell?.({
                    rowId: row().id,
                    column: entry().column.key,
                    value: cellValue(),
                  })}
                </Show>
              );
              return (
                <td class={classes(TABLE_PARTS.cell, end(entry().column.align))}>
                  <Show
                    when={isEditing()}
                    fallback={
                      <Show
                        when={isEditable()}
                        fallback={
                          <Show when={entry().column.key === pressColumn()} fallback={content()}>
                            <button
                              type="button"
                              class={TABLE_PARTS.rowBtn}
                              onClick={() => props.onRowPress?.(row().id)}
                            >
                              {content()}
                            </button>
                          </Show>
                        }
                      >
                        <button
                          type="button"
                          class={TABLE_PARTS.cellBtn}
                          aria-label={`${editCellLabel()}: ${entry().column.label}, ${cellValue()}`}
                          onClick={() => startEdit(row().id, entry().column.key, cellValue())}
                        >
                          {cellValue()}
                        </button>
                      </Show>
                    }
                  >
                    <input
                      type="text"
                      class={TABLE_PARTS.cellInput}
                      aria-label={`${editCellLabel()}: ${entry().column.label}, ${row().cells[0] ?? row().id}`}
                      data-uses-escape=""
                      value={draftValue()}
                      ref={(el) =>
                        queueMicrotask(() => {
                          if (document.activeElement !== el) el.focus();
                        })
                      }
                      onInput={(event) => setDraftValue(event.currentTarget.value)}
                      onKeyDown={(event) => handleEditKey(row().id, entry().column.key, event)}
                      onBlur={(event) =>
                        commitEdit(row().id, entry().column.key, event.currentTarget.value)
                      }
                    />
                  </Show>
                </td>
              );
            }}
          </For>
        </tr>
        <Show when={isExpanded() && row().details !== undefined}>
          <tr class={TABLE_PARTS.detailRow}>
            <td class={TABLE_PARTS.detailCell} colspan={colSpan()}>
              {row().details}
            </td>
          </tr>
        </Show>
      </>
    );
  };

  return (
    <div
      {...rootAttributes(props)}
      ref={setFrame}
      class={classes(
        ROOT,
        props.stickyHeader && TABLE_PARTS.stickyHeader,
        props.stickyFirstColumn && TABLE_PARTS.stickyFirstColumn,
        props.class,
      )}
      style={props.style}
    >
      <Show when={props.columnToggle}>
        <div class={TABLE_PARTS.toolbar} role="group" aria-label={columnsLabel()}>
          <span class={TABLE_PARTS.toolbarLabel}>{columnsLabel()}</span>
          <For each={hideableColumns()}>
            {(column) => {
              const isVisible = () => !hiddenColumnSet().has(column.key);
              return (
                <button
                  type="button"
                  class={TABLE_PARTS.columnToggle}
                  aria-pressed={isVisible() ? "true" : "false"}
                  onClick={() => handleToggleColumn(column.key)}
                >
                  {column.label}
                </button>
              );
            }}
          </For>
        </div>
      </Show>
      <table
        class={TABLE_PARTS.table}
        aria-label={props.label}
        aria-rowcount={virtual() ? visibleRows().length + 1 : undefined}
      >
        <thead>
          <tr class={TABLE_PARTS.row}>
            <Show when={props.expandable}>
              <th
                scope="col"
                class={classes(TABLE_PARTS.header, TABLE_PARTS.expand)}
                aria-label={expandRowLabel()}
              />
            </Show>
            <Show when={props.selectable}>
              <th scope="col" class={classes(TABLE_PARTS.header, TABLE_PARTS.select)}>
                <Checkbox
                  aria-label={selectAllLabel()}
                  checked={selectAll().checked}
                  indeterminate={selectAll().indeterminate}
                  onChange={() =>
                    props.onSelectedRowsChange?.(
                      toggleAllTableRows(visibleRows(), props.selectedRows),
                    )
                  }
                />
              </th>
            </Show>
            <For each={visibleColumns()} keyed={columnKey}>
              {(entry, at) => {
                const column = () => entry().column;
                const direction = () => columnSort(props.sort, column().key);
                const widthStyle = () => tableColumnStyle(column(), columnWidths()[column().key]);
                return (
                  <th
                    scope="col"
                    aria-sort={direction()}
                    // Its text alone, without the names of the controls beside it.
                    aria-label={
                      props.reorderableColumns || props.resizableColumns
                        ? column().label
                        : undefined
                    }
                    class={classes(TABLE_PARTS.header, end(column().align))}
                    style={widthStyle()}
                  >
                    <Show when={props.reorderableColumns}>
                      <button
                        type="button"
                        {...tableGripAttributes(
                          moveColumnLabel(),
                          column(),
                          at(),
                          visibleColumns().length,
                        )}
                        class={TABLE_PARTS.grip}
                        onPointerDown={(event) =>
                          dragTableColumn(event, (to) => handleMoveColumn(column().key, to))
                        }
                        onKeyDown={(event) => keyGrip(column().key, event)}
                      >
                        <Icon icon={gripVertical} size="xs" />
                      </button>
                    </Show>
                    <Show when={column().sortable} fallback={column().label}>
                      <button
                        type="button"
                        class={TABLE_PARTS.sort}
                        onClick={() => props.onSortChange?.(nextSort(props.sort, column().key))}
                      >
                        {column().label}
                        <Icon icon={sortIcon(direction())} size="xs" />
                      </button>
                    </Show>
                    <Show when={props.resizableColumns}>
                      <button
                        type="button"
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`${resizeLabel()}: ${column().label}`}
                        class={TABLE_PARTS.resize}
                        onPointerDown={(event) => startResize(column().key, event)}
                        onKeyDown={(event) => keyResize(column().key, event)}
                      />
                    </Show>
                  </th>
                );
              }}
            </For>
          </tr>
          <Show when={showFilterRow()}>
            <tr class={TABLE_PARTS.filterRow}>
              <Show when={props.expandable}>
                {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- empty alignment cell in filter row */}
                <td class={classes(TABLE_PARTS.filterCell, TABLE_PARTS.expand)} />
              </Show>
              <Show when={props.selectable}>
                {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- empty alignment cell in filter row */}
                <td class={classes(TABLE_PARTS.filterCell, TABLE_PARTS.select)} />
              </Show>
              <For each={visibleColumns()} keyed={columnKey}>
                {(entry) => (
                  <td class={TABLE_PARTS.filterCell}>
                    <Show when={tableColumnHas(entry().column, "filterable", props.filterable)}>
                      <input
                        type="text"
                        class={TABLE_PARTS.filterInput}
                        aria-label={`${filterColumnLabel()}: ${entry().column.label}`}
                        placeholder={entry().column.label}
                        value={tableFilterValue(activeFilters(), entry().column.key)}
                        onInput={(event) =>
                          handleFilterChange(entry().column.key, event.currentTarget.value)
                        }
                      />
                    </Show>
                  </td>
                )}
              </For>
            </tr>
          </Show>
        </thead>
        <tbody
          ref={(element) => {
            body = element;
          }}
        >
          <Show
            when={visibleRows().length > 0 || props.empty === undefined}
            fallback={
              <tr class={TABLE_PARTS.row}>
                <td class={TABLE_PARTS.empty} colspan={colSpan()}>
                  {props.empty}
                </td>
              </tr>
            }
          >
            <Show
              when={!isGrouped()}
              fallback={
                <For each={groups()} keyed={groupKey}>
                  {(group) => (
                    <>
                      <tr class={TABLE_PARTS.groupRow}>
                        <td class={TABLE_PARTS.groupCell} colspan={colSpan()}>
                          {group().key} ({group().rows.length})
                        </td>
                      </tr>
                      <For each={group().rows} keyed={rowKey}>
                        {(row, rowIndex) => renderDataRow(row, rowIndex, () => false)}
                      </For>
                    </>
                  )}
                </For>
              }
            >
              <Show when={virtual() && drawn.before() > 0}>
                <tr aria-hidden="true" class="acme-table__spacer">
                  {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                  <td colspan={colSpan()} style={{ height: `${drawn.before()}px` }} />
                </tr>
              </Show>
              <For each={drawn.items()} keyed={rowKey}>
                {(row, rowIndex) => renderDataRow(row, rowIndex, virtual)}
              </For>
              <Show when={virtual() && drawn.after() > 0}>
                <tr aria-hidden="true" class="acme-table__spacer">
                  {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                  <td colspan={colSpan()} style={{ height: `${drawn.after()}px` }} />
                </tr>
              </Show>
            </Show>
          </Show>
        </tbody>
      </table>
      <Show when={props.pageSize && props.pageSize > 0 && paged().pageCount > 1}>
        <div class={TABLE_PARTS.footer}>
          <Pagination count={paged().pageCount} value={paged().page} onChange={handlePageChange} />
        </div>
      </Show>
    </div>
  );
}
