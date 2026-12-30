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
  rootAttributes,
  rootPart,
  setTableFilter,
  sortIcon,
  TABLE_PARTS,
  type TableBaseProps,
  type TableCell,
  type TableCellEdit,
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
import {
  Fragment,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Checkbox } from "./Checkbox.tsx";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Pagination } from "./Pagination.tsx";
import type { RootProps } from "./root.ts";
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

export type TableProps = TableBaseProps &
  RootProps & {
    /**
     * Called with the sort a press on a sortable column's header asks for. The app sorts the
     * rows and gives the table the new `sort`.
     */
    onSortChange?: (sort: TableSort) => void;
    /** Called with the updated list of selected row IDs when `selectable` is on. */
    onSelectedRowsChange?: (ids: string[]) => void;
    /** Called with the 1-based page number when paginated. */
    onPageChange?: (page: number) => void;
    /** Called with the updated list of expanded row IDs when `expandable` is on. */
    onExpandedRowsChange?: (ids: string[]) => void;
    /** Called with the updated per-column filters when filtering is enabled. */
    onFiltersChange?: (filters: TableFilter[]) => void;
    /** Called with the updated list of hidden column keys when `columnToggle` is on. */
    onHiddenColumnsChange?: (keys: string[]) => void;
    /** Called with the keys of all columns in their new order, once for each move. */
    onColumnOrderChange?: (keys: string[]) => void;
    /** Called when an inline cell edit is committed. */
    onCellEdit?: (edit: TableCellEdit) => void;
    /**
     * Draws the cells of each column that is `custom`. It may hold controls: a press on one does
     * not press the row.
     */
    renderCell?: (cell: TableCell) => ReactNode;
    /** Makes each row one to press, with a button named by its first text, and gets its id. */
    onRowPress?: (id: string) => void;
  };

const TABLE_ROW_SELECTOR = `tr.${TABLE_PARTS.row}`;

/**
 * Rows of data under a row of column headers, to read and compare across. Supports sortable
 * columns, optional sticky header/first column, pointer column resizing, row multi-selection,
 * integrated pagination, expandable detail rows, per-column filtering, column visibility toggles
 * and order, row grouping, and inline cell editing.
 */
export function Table(props: TableProps) {
  const labels = useLabels();
  const {
    label,
    columns,
    rows,
    sort,
    empty,
    stickyHeader = false,
    stickyFirstColumn = false,
    resizableColumns = false,
    selectable = false,
    selectedRows,
    page,
    pageSize,
    totalRows,
    expandable = false,
    expandedRows,
    filterable = false,
    filters,
    columnToggle = false,
    hiddenColumns,
    reorderableColumns = false,
    columnOrder,
    groupBy,
    editable = false,
    onSortChange,
    onSelectedRowsChange,
    onPageChange,
    onExpandedRowsChange,
    onFiltersChange,
    onHiddenColumnsChange,
    onColumnOrderChange,
    onCellEdit,
    renderCell,
    onRowPress,
    className,
    style,
  } = props;
  const resizeColumnLabel = props.resizeColumnLabel ?? labels.resizeColumn;
  const selectAllLabel = props.selectAllLabel ?? labels.selectAll;
  const selectRowLabel = props.selectRowLabel ?? labels.selectRow;
  const expandRowLabel = props.expandRowLabel ?? labels.expandRow;
  const collapseRowLabel = props.collapseRowLabel ?? labels.collapseRow;
  const filterColumnLabel = props.filterColumnLabel ?? labels.filterColumn;
  const columnsLabel = props.columnsLabel ?? labels.columns;
  const moveColumnLabel = props.moveColumnLabel ?? labels.moveColumn;
  const editCellLabel = props.editCellLabel ?? labels.editCell;

  const [internalPage, setInternalPage] = useState(1);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [internalExpandedRows, setInternalExpandedRows] = useState<string[]>([]);
  const [internalFilters, setInternalFilters] = useState<TableFilter[]>([]);
  const [internalHiddenColumns, setInternalHiddenColumns] = useState<string[]>([]);
  const [internalColumnOrder, setInternalColumnOrder] = useState<string[]>([]);
  const [editingCell, setEditingCell] = useState<{ rowId: string; columnKey: string } | null>(null);
  const [draftValue, setDraftValue] = useState("");
  // The cell whose text is still to be handed over: a field that goes loses the focus too, after
  // its text was taken or given up, or once another cell is open.
  const openEditRef = useRef<{ rowId: string; columnKey: string } | null>(null);
  const editedCellRef = useRef<Element | null>(null);

  const activeExpandedRows = expandedRows !== undefined ? expandedRows : internalExpandedRows;
  const activeFilters = filters !== undefined ? filters : internalFilters;
  const activeHiddenColumns = hiddenColumns !== undefined ? hiddenColumns : internalHiddenColumns;

  const activeColumnOrder = columnOrder !== undefined ? columnOrder : internalColumnOrder;

  const visibleColumns = visibleTableColumns(columns, activeHiddenColumns, activeColumnOrder);
  const pressColumn = onRowPress ? tablePressColumn(visibleColumns, editable) : undefined;
  const filteredRows = filterTableRows(rows, columns, activeFilters);
  const activePage = page ?? internalPage;
  const paged = paginatedTableRows(filteredRows, activePage, pageSize, totalRows);
  const visibleRows = paged.rows;
  const groups = groupBy ? groupTableRows(visibleRows, columns, groupBy) : [];
  const isGrouped = Boolean(groupBy && groups.length > 0);
  const showFilterRow = visibleColumns.some(({ column }) =>
    tableColumnHas(column, "filterable", filterable),
  );
  const selectAll = tableSelectAllState(visibleRows, selectedRows);
  const selectedSet = new Set(selectedRows ?? []);
  const expandedSet = new Set(activeExpandedRows);
  const hiddenSet = new Set(activeHiddenColumns);
  const colSpan = Math.max(1, visibleColumns.length + (selectable ? 1 : 0) + (expandable ? 1 : 0));
  const virtual = !isGrouped && !expandable && isVirtualTable(visibleRows);
  const [scroller] = useState(() => createRowScroller({ rowHeight: 40, followAncestor: true }));
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const frame = frameRef.current;
    return frame ? keepScrollInReach(frame, frame.querySelector("table")) : undefined;
  }, []);
  const drawn = useVirtualRows(
    scroller,
    virtual,
    visibleRows,
    true,
    () => bodyRef.current,
    TABLE_ROW_SELECTOR,
  );

  const handlePageChange = (nextPage: number) => {
    if (page === undefined) setInternalPage(nextPage);
    onPageChange?.(nextPage);
  };

  const handleToggleExpand = (rowId: string) => {
    const next = toggleExpandedRow(activeExpandedRows, rowId);
    if (expandedRows === undefined) setInternalExpandedRows(next);
    onExpandedRowsChange?.(next);
  };

  const handleFilterChange = (columnKey: string, value: string) => {
    const next = setTableFilter(activeFilters, columnKey, value);
    if (filters === undefined) setInternalFilters(next);
    onFiltersChange?.(next);
  };

  const handleToggleColumn = (columnKey: string) => {
    const next = toggleHiddenColumn(activeHiddenColumns, columnKey);
    if (hiddenColumns === undefined) setInternalHiddenColumns(next);
    onHiddenColumnsChange?.(next);
  };

  const handleMoveColumn = (from: number, to: number) => {
    const next = moveTableColumn(columns, activeHiddenColumns, activeColumnOrder, from, to);
    if (columnOrder === undefined) setInternalColumnOrder(next);
    onColumnOrderChange?.(next);
  };

  const commitEdit = (rowId: string, columnKey: string, value: string) => {
    const open = openEditRef.current;
    if (open?.rowId !== rowId || open.columnKey !== columnKey) return;
    openEditRef.current = null;
    setEditingCell(null);
    onCellEdit?.({ rowId, column: columnKey, value });
  };

  const startEdit = (rowId: string, columnKey: string, currentValue: string) => {
    // A press leaves the open field first, and a click from a script or a screen reader does not.
    const open = openEditRef.current;
    if (open) commitEdit(open.rowId, open.columnKey, draftValue);
    openEditRef.current = { rowId, columnKey };
    setEditingCell({ rowId, columnKey });
    setDraftValue(currentValue);
  };

  const cancelEdit = () => {
    openEditRef.current = null;
    setEditingCell(null);
  };

  useLayoutEffect(() => {
    if (editingCell) return;
    focusEditedCell(editedCellRef.current);
    editedCellRef.current = null;
  }, [editingCell]);

  const startResize = (key: string, event: PointerEvent<HTMLButtonElement>) => {
    const header = event.currentTarget.parentElement;
    if (!header) return;
    event.preventDefault();
    const startX = event.clientX;
    const growth = columnGrowth(header);
    const startWidth = columnWidths[key] ?? header.getBoundingClientRect().width;
    const onMove = (moveEvent: globalThis.PointerEvent) => {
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

  const keyResize = (key: string, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const header = event.currentTarget.parentElement;
    const current = columnWidths[key] ?? header?.getBoundingClientRect().width ?? 160;
    const step = event.key === "ArrowRight" ? 16 : -16;
    const delta = header ? step * columnGrowth(header) : step;
    setColumnWidths((prev) => ({ ...prev, [key]: clampColumnWidth(current + delta) }));
  };

  const renderDataRow = (row: TableRow, rowIndex: number, isVirtualRow: boolean) => {
    const isSelected = selectable && selectedSet.has(row.id);
    const isExpanded = expandable && expandedSet.has(row.id);
    return (
      <Fragment key={row.id}>
        <tr
          aria-rowindex={isVirtualRow ? drawn.start + rowIndex + 2 : undefined}
          aria-selected={selectable ? isSelected : undefined}
          className={classes(
            TABLE_PARTS.row,
            isSelected && TABLE_PARTS.rowSelected,
            pressColumn !== undefined && TABLE_PARTS.rowPressable,
          )}
          onClick={
            pressColumn === undefined
              ? undefined
              : (event) => {
                  if (pressesTableRow(event.currentTarget, event.nativeEvent)) onRowPress?.(row.id);
                }
          }
        >
          {expandable && (
            <td className={classes(TABLE_PARTS.cell, TABLE_PARTS.expand)}>
              {row.details !== undefined && (
                <button
                  type="button"
                  className={TABLE_PARTS.expandBtn}
                  aria-expanded={isExpanded}
                  aria-label={`${isExpanded ? collapseRowLabel : expandRowLabel}: ${row.cells[0] ?? row.id}`}
                  onClick={() => handleToggleExpand(row.id)}
                >
                  <Icon icon={expandIcon(isExpanded)} size="xs" />
                </button>
              )}
            </td>
          )}
          {selectable && (
            <td className={classes(TABLE_PARTS.cell, TABLE_PARTS.select)}>
              <Checkbox
                aria-label={`${selectRowLabel} ${row.cells[0] ?? row.id}`}
                checked={isSelected}
                onChange={() =>
                  onSelectedRowsChange?.(toggleTableRowSelection(selectedRows, row.id))
                }
              />
            </td>
          )}
          {visibleColumns.map(({ column, index }) => {
            const cellValue = row.cells[index] ?? "";
            const isEditable = tableColumnHas(column, "editable", editable);
            const content =
              column.custom && renderCell
                ? renderCell({ rowId: row.id, column: column.key, value: cellValue })
                : row.cells[index];
            const isEditing =
              isEditable && editingCell?.rowId === row.id && editingCell?.columnKey === column.key;
            return (
              <td
                key={column.key}
                className={classes(TABLE_PARTS.cell, column.align === "end" && TABLE_PARTS.end)}
              >
                {isEditing ? (
                  <input
                    type="text"
                    className={TABLE_PARTS.cellInput}
                    aria-label={`${editCellLabel}: ${column.label}, ${row.cells[0] ?? row.id}`}
                    data-uses-escape=""
                    value={draftValue}
                    ref={(element) => {
                      if (element && document.activeElement !== element) element.focus();
                    }}
                    onChange={(event) => setDraftValue(event.currentTarget.value)}
                    onKeyDown={(event) => {
                      const action = tableEditKey(event.nativeEvent);
                      if (!action) return;
                      event.preventDefault();
                      editedCellRef.current = event.currentTarget.parentElement;
                      if (action === "cancel") cancelEdit();
                      else commitEdit(row.id, column.key, event.currentTarget.value);
                    }}
                    onBlur={(event) => commitEdit(row.id, column.key, event.currentTarget.value)}
                  />
                ) : isEditable ? (
                  <button
                    type="button"
                    className={TABLE_PARTS.cellBtn}
                    aria-label={`${editCellLabel}: ${column.label}, ${cellValue}`}
                    onClick={() => startEdit(row.id, column.key, cellValue)}
                  >
                    {cellValue}
                  </button>
                ) : column.key === pressColumn ? (
                  <button
                    type="button"
                    className={TABLE_PARTS.rowBtn}
                    onClick={() => onRowPress?.(row.id)}
                  >
                    {content}
                  </button>
                ) : (
                  content
                )}
              </td>
            );
          })}
        </tr>
        {isExpanded && row.details !== undefined && (
          <tr className={TABLE_PARTS.detailRow}>
            <td className={TABLE_PARTS.detailCell} colSpan={colSpan}>
              {row.details}
            </td>
          </tr>
        )}
      </Fragment>
    );
  };

  return (
    <div
      {...rootAttributes(props)}
      ref={frameRef}
      className={classes(
        rootPart("Table"),
        stickyHeader && TABLE_PARTS.stickyHeader,
        stickyFirstColumn && TABLE_PARTS.stickyFirstColumn,
        className,
      )}
      style={style}
    >
      {columnToggle && (
        <div className={TABLE_PARTS.toolbar} role="group" aria-label={columnsLabel}>
          <span className={TABLE_PARTS.toolbarLabel}>{columnsLabel}</span>
          {hideableTableColumns(columns).map((column) => {
            const isVisible = !hiddenSet.has(column.key);
            return (
              <button
                key={column.key}
                type="button"
                className={TABLE_PARTS.columnToggle}
                aria-pressed={isVisible}
                onClick={() => handleToggleColumn(column.key)}
              >
                {column.label}
              </button>
            );
          })}
        </div>
      )}
      <table
        className={TABLE_PARTS.table}
        aria-label={label}
        aria-rowcount={virtual ? visibleRows.length + 1 : undefined}
      >
        <thead>
          <tr className={TABLE_PARTS.row}>
            {expandable && (
              <th
                scope="col"
                className={classes(TABLE_PARTS.header, TABLE_PARTS.expand)}
                aria-label={expandRowLabel}
              />
            )}
            {selectable && (
              <th scope="col" className={classes(TABLE_PARTS.header, TABLE_PARTS.select)}>
                <Checkbox
                  aria-label={selectAllLabel}
                  checked={selectAll.checked}
                  indeterminate={selectAll.indeterminate}
                  onChange={() =>
                    onSelectedRowsChange?.(toggleAllTableRows(visibleRows, selectedRows))
                  }
                />
              </th>
            )}
            {visibleColumns.map(({ column }, at) => {
              const direction = columnSort(sort, column.key);
              const width = tableColumnStyle(column, columnWidths[column.key]);
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={direction}
                  // Its text alone, without the names of the controls beside it.
                  aria-label={reorderableColumns || resizableColumns ? column.label : undefined}
                  className={classes(TABLE_PARTS.header, column.align === "end" && TABLE_PARTS.end)}
                  style={width && { width: width.width, minWidth: width["min-width"] }}
                >
                  {reorderableColumns && (
                    <button
                      type="button"
                      {...tableGripAttributes(moveColumnLabel, column, at, visibleColumns.length)}
                      className={TABLE_PARTS.grip}
                      onPointerDown={(event) =>
                        dragTableColumn(event, (to) => handleMoveColumn(at, to))
                      }
                      onKeyDown={(event) => {
                        const to = tableGripKey(event, at, visibleColumns.length);
                        if (to === undefined) return;
                        event.preventDefault();
                        if (to === at) return;
                        keepTableGripFocus(event.currentTarget);
                        handleMoveColumn(at, to);
                      }}
                    >
                      <Icon icon={gripVertical} size="xs" />
                    </button>
                  )}
                  {column.sortable ? (
                    <button
                      type="button"
                      className={TABLE_PARTS.sort}
                      onClick={() => onSortChange?.(nextSort(sort, column.key))}
                    >
                      {column.label}
                      <Icon icon={sortIcon(direction)} size="xs" />
                    </button>
                  ) : (
                    column.label
                  )}
                  {resizableColumns && (
                    <button
                      type="button"
                      role="separator"
                      aria-orientation="vertical"
                      aria-label={`${resizeColumnLabel}: ${column.label}`}
                      className={TABLE_PARTS.resize}
                      onPointerDown={(event) => startResize(column.key, event)}
                      onKeyDown={(event) => keyResize(column.key, event)}
                    />
                  )}
                </th>
              );
            })}
          </tr>
          {showFilterRow && (
            <tr className={TABLE_PARTS.filterRow}>
              {expandable && (
                // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- empty alignment cell in filter row
                <td className={classes(TABLE_PARTS.filterCell, TABLE_PARTS.expand)} />
              )}
              {selectable && (
                // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- empty alignment cell in filter row
                <td className={classes(TABLE_PARTS.filterCell, TABLE_PARTS.select)} />
              )}
              {visibleColumns.map(({ column }) => (
                <td key={column.key} className={TABLE_PARTS.filterCell}>
                  {tableColumnHas(column, "filterable", filterable) && (
                    <input
                      type="text"
                      className={TABLE_PARTS.filterInput}
                      aria-label={`${filterColumnLabel}: ${column.label}`}
                      placeholder={column.label}
                      value={tableFilterValue(activeFilters, column.key)}
                      onChange={(event) =>
                        handleFilterChange(column.key, event.currentTarget.value)
                      }
                    />
                  )}
                </td>
              ))}
            </tr>
          )}
        </thead>
        <tbody ref={bodyRef}>
          {visibleRows.length === 0 && empty !== undefined ? (
            <tr className={TABLE_PARTS.row}>
              <td className={TABLE_PARTS.empty} colSpan={colSpan}>
                {empty}
              </td>
            </tr>
          ) : isGrouped ? (
            groups.map((group) => (
              <Fragment key={group.key}>
                <tr className={TABLE_PARTS.groupRow}>
                  <td className={TABLE_PARTS.groupCell} colSpan={colSpan}>
                    {group.key} ({group.rows.length})
                  </td>
                </tr>
                {group.rows.map((row, rowIndex) => renderDataRow(row, rowIndex, false))}
              </Fragment>
            ))
          ) : (
            <>
              {virtual && drawn.before > 0 ? (
                <tr aria-hidden="true" className="acme-table__spacer">
                  {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                  <td colSpan={colSpan} style={{ height: `${drawn.before}px` }} />
                </tr>
              ) : null}
              {drawn.items.map((row, rowIndex) => renderDataRow(row, rowIndex, virtual))}
              {virtual && drawn.after > 0 ? (
                <tr aria-hidden="true" className="acme-table__spacer">
                  {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                  <td colSpan={colSpan} style={{ height: `${drawn.after}px` }} />
                </tr>
              ) : null}
            </>
          )}
        </tbody>
      </table>
      {pageSize && pageSize > 0 && paged.pageCount > 1 && (
        <div className={TABLE_PARTS.footer}>
          <Pagination count={paged.pageCount} value={paged.page} onChange={handlePageChange} />
        </div>
      )}
    </div>
  );
}
