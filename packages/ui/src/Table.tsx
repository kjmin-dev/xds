import {
  clampColumnWidth,
  classes,
  columnSort,
  createRowScroller,
  isVirtualTable,
  nextSort,
  paginatedTableRows,
  rootAttributes,
  rootPart,
  sortIcon,
  TABLE_PARTS,
  type TableBaseProps,
  type TableSort,
  tableSelectAllState,
  toggleAllTableRows,
  toggleTableRowSelection,
} from "@acme/ui-core";
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { Checkbox } from "./Checkbox.tsx";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Pagination } from "./Pagination.tsx";
import type { RootProps } from "./root.ts";
import { useVirtualRows } from "./virtual-rows.ts";

export type { SortDirection, TableColumn, TableRow, TableSort } from "@acme/ui-core";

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
  };

const TABLE_ROW_SELECTOR = `tr.${TABLE_PARTS.row}`;

/**
 * Rows of data under a row of column headers, to read and compare across. Supports sortable
 * columns, optional sticky header/first column, pointer column resizing, row multi-selection,
 * and integrated pagination.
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
    onSortChange,
    onSelectedRowsChange,
    onPageChange,
    className,
    style,
  } = props;
  const resizeColumnLabel = props.resizeColumnLabel ?? labels.resizeColumn;
  const selectAllLabel = props.selectAllLabel ?? labels.selectAll;
  const selectRowLabel = props.selectRowLabel ?? labels.selectRow;

  const [internalPage, setInternalPage] = useState(1);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});

  const activePage = page ?? internalPage;
  const paged = paginatedTableRows(rows, activePage, pageSize, totalRows);
  const visibleRows = paged.rows;
  const selectAll = tableSelectAllState(visibleRows, selectedRows);
  const selectedSet = new Set(selectedRows ?? []);
  const colSpan = columns.length + (selectable ? 1 : 0);
  const virtual = isVirtualTable(visibleRows);
  const [scroller] = useState(() => createRowScroller({ rowHeight: 40, followAncestor: true }));
  const bodyRef = useRef<HTMLTableSectionElement>(null);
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

  const startResize = (key: string, event: PointerEvent<HTMLButtonElement>) => {
    const header = event.currentTarget.parentElement;
    if (!header) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = columnWidths[key] ?? header.getBoundingClientRect().width;
    const onMove = (moveEvent: globalThis.PointerEvent) => {
      const next = clampColumnWidth(startWidth + (moveEvent.clientX - startX));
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
    const delta = event.key === "ArrowRight" ? 16 : -16;
    setColumnWidths((prev) => ({ ...prev, [key]: clampColumnWidth(current + delta) }));
  };

  return (
    <div
      {...rootAttributes(props)}
      className={classes(
        rootPart("Table"),
        stickyHeader && TABLE_PARTS.stickyHeader,
        stickyFirstColumn && TABLE_PARTS.stickyFirstColumn,
        className,
      )}
      style={style}
    >
      <table
        className={TABLE_PARTS.table}
        aria-label={label}
        aria-rowcount={virtual ? visibleRows.length + 1 : undefined}
      >
        <thead>
          <tr className={TABLE_PARTS.row}>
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
            {columns.map((column) => {
              const direction = columnSort(sort, column.key);
              const width = columnWidths[column.key];
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={direction}
                  className={classes(TABLE_PARTS.header, column.align === "end" && TABLE_PARTS.end)}
                  style={width ? { width: `${width}px`, minWidth: `${width}px` } : undefined}
                >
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
        </thead>
        <tbody ref={bodyRef}>
          {visibleRows.length === 0 && empty !== undefined ? (
            <tr className={TABLE_PARTS.row}>
              <td className={TABLE_PARTS.empty} colSpan={colSpan}>
                {empty}
              </td>
            </tr>
          ) : (
            <>
              {virtual && drawn.before > 0 ? (
                <tr aria-hidden="true" className="acme-table__spacer">
                  {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                  <td colSpan={colSpan} style={{ height: `${drawn.before}px` }} />
                </tr>
              ) : null}
              {drawn.items.map((row, rowIndex) => {
                const isSelected = selectable && selectedSet.has(row.id);
                return (
                  <tr
                    key={row.id}
                    aria-rowindex={virtual ? drawn.start + rowIndex + 2 : undefined}
                    aria-selected={selectable ? isSelected : undefined}
                    className={classes(TABLE_PARTS.row, isSelected && TABLE_PARTS.rowSelected)}
                  >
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
                    {columns.map((column, index) => (
                      <td
                        key={column.key}
                        className={classes(
                          TABLE_PARTS.cell,
                          column.align === "end" && TABLE_PARTS.end,
                        )}
                      >
                        {row.cells[index]}
                      </td>
                    ))}
                  </tr>
                );
              })}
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
