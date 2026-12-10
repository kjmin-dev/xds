import {
  clampColumnWidth,
  classes,
  columnSort,
  createRowScroller,
  isVirtualTable,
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
import { createSignal, For, Show } from "solid-js";
import { Checkbox } from "./Checkbox.tsx";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Pagination } from "./Pagination.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { createVirtualRows } from "./virtual-rows.ts";

export type { SortDirection, TableColumn, TableRow, TableSort } from "@acme/ui-core";

export type TableProps = TableBaseProps &
  RootProps & {
    onSortChange?: (sort: TableSort) => void;
    onSelectedRowsChange?: (ids: string[]) => void;
    onPageChange?: (page: number) => void;
  };

const ROOT = rootPart("Table");
const TABLE_ROW_SELECTOR = `tr.${TABLE_PARTS.row}`;

export function Table(props: TableProps) {
  const labels = useLabels();
  const [internalPage, setInternalPage] = createSignal(1);
  const [columnWidths, setColumnWidths] = createSignal<Record<string, number>>({});

  const end = (align: string | undefined) => align === "end" && TABLE_PARTS.end;
  const paged = () =>
    paginatedTableRows(props.rows, props.page ?? internalPage(), props.pageSize, props.totalRows);
  const visibleRows = () => paged().rows;
  const selectAll = () => tableSelectAllState(visibleRows(), props.selectedRows);
  const colSpan = () => props.columns.length + (props.selectable ? 1 : 0);
  const virtual = () => isVirtualTable(visibleRows());
  const scroller = createRowScroller({ rowHeight: 40, followAncestor: true });
  let body: HTMLTableSectionElement | undefined;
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

  const handlePageChange = (nextPage: number) => {
    if (props.page === undefined) setInternalPage(nextPage);
    props.onPageChange?.(nextPage);
  };

  const startResize = (key: string, event: PointerEvent & { currentTarget: HTMLButtonElement }) => {
    const header = event.currentTarget.parentElement;
    if (!header) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = columnWidths()[key] ?? header.getBoundingClientRect().width;
    const onMove = (moveEvent: PointerEvent) => {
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

  const keyResize = (key: string, event: KeyboardEvent & { currentTarget: HTMLButtonElement }) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const header = event.currentTarget.parentElement;
    const current = columnWidths()[key] ?? header?.getBoundingClientRect().width ?? 160;
    const delta = event.key === "ArrowRight" ? 16 : -16;
    setColumnWidths((prev) => ({ ...prev, [key]: clampColumnWidth(current + delta) }));
  };

  return (
    <div
      {...rootAttributes(props)}
      class={classes(
        ROOT,
        props.stickyHeader && TABLE_PARTS.stickyHeader,
        props.stickyFirstColumn && TABLE_PARTS.stickyFirstColumn,
        props.class,
      )}
      style={props.style}
    >
      <table
        class={TABLE_PARTS.table}
        aria-label={props.label}
        aria-rowcount={virtual() ? visibleRows().length + 1 : undefined}
      >
        <thead>
          <tr class={TABLE_PARTS.row}>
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
            <For each={props.columns}>
              {(column) => {
                const direction = () => columnSort(props.sort, column.key);
                const widthStyle = () => {
                  const w = columnWidths()[column.key];
                  return w ? { width: `${w}px`, "min-width": `${w}px` } : undefined;
                };
                return (
                  <th
                    scope="col"
                    aria-sort={direction()}
                    class={classes(TABLE_PARTS.header, end(column.align))}
                    style={widthStyle()}
                  >
                    <Show when={column.sortable} fallback={column.label}>
                      <button
                        type="button"
                        class={TABLE_PARTS.sort}
                        onClick={() => props.onSortChange?.(nextSort(props.sort, column.key))}
                      >
                        {column.label}
                        <Icon icon={sortIcon(direction())} size="xs" />
                      </button>
                    </Show>
                    <Show when={props.resizableColumns}>
                      <button
                        type="button"
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`${resizeLabel()}: ${column.label}`}
                        class={TABLE_PARTS.resize}
                        onPointerDown={(event) => startResize(column.key, event)}
                        onKeyDown={(event) => keyResize(column.key, event)}
                      />
                    </Show>
                  </th>
                );
              }}
            </For>
          </tr>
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
            <Show when={virtual() && drawn.before() > 0}>
              <tr aria-hidden="true" class="acme-table__spacer">
                {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                <td colspan={colSpan()} style={{ height: `${drawn.before()}px` }} />
              </tr>
            </Show>
            <For each={drawn.items()}>
              {(row, rowIndex) => {
                const isSelected = () =>
                  Boolean(props.selectable && props.selectedRows?.includes(row.id));
                return (
                  <tr
                    aria-rowindex={virtual() ? drawn.start() + rowIndex() + 2 : undefined}
                    aria-selected={props.selectable ? (isSelected() ? "true" : "false") : undefined}
                    class={classes(TABLE_PARTS.row, isSelected() && TABLE_PARTS.rowSelected)}
                  >
                    <Show when={props.selectable}>
                      <td class={classes(TABLE_PARTS.cell, TABLE_PARTS.select)}>
                        <Checkbox
                          aria-label={`${selectRowLabel()} ${row.cells[0] ?? row.id}`}
                          checked={isSelected()}
                          onChange={() =>
                            props.onSelectedRowsChange?.(
                              toggleTableRowSelection(props.selectedRows, row.id),
                            )
                          }
                        />
                      </td>
                    </Show>
                    <For each={props.columns}>
                      {(column, index) => (
                        <td class={classes(TABLE_PARTS.cell, end(column.align))}>
                          {row.cells[index()]}
                        </td>
                      )}
                    </For>
                  </tr>
                );
              }}
            </For>
            <Show when={virtual() && drawn.after() > 0}>
              <tr aria-hidden="true" class="acme-table__spacer">
                {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                <td colspan={colSpan()} style={{ height: `${drawn.after()}px` }} />
              </tr>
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
