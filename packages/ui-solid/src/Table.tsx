import {
  classes,
  columnSort,
  createRowScroller,
  isVirtualTable,
  nextSort,
  rootPart,
  sortIcon,
  TABLE_PARTS,
  type TableBaseProps,
  type TableSort,
} from "@acme/ui-core";
import { For, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { createVirtualRows } from "./virtual-rows.ts";

export type { SortDirection, TableColumn, TableRow, TableSort } from "@acme/ui-core";

export type TableProps = TableBaseProps &
  RootProps & {
    /**
     * Called with the sort a press on a sortable column's header asks for. The app sorts the
     * rows and gives the table the new `sort`.
     */
    onSortChange?: (sort: TableSort) => void;
  };

const ROOT = rootPart("Table");
const TABLE_ROW_SELECTOR = `tr.${TABLE_PARTS.row}`;

/**
 * Rows of data under a row of column headers, to read and compare across. The header of a
 * sortable column is a button that asks for the rows sorted by it, ascending first and then the
 * other way, and the header they are sorted by says so with `aria-sort` and an arrow. The rows
 * are shown in the order given. Where the columns do not fit, the table scrolls sideways.
 */
export function Table(props: TableProps) {
  const end = (align: string | undefined) => align === "end" && TABLE_PARTS.end;
  const virtual = () => isVirtualTable(props.rows);
  const scroller = createRowScroller({ rowHeight: 40, followAncestor: true });
  let body: HTMLTableSectionElement | undefined;
  const drawn = createVirtualRows(
    scroller,
    virtual,
    () => props.rows,
    () => true,
    () => body,
    TABLE_ROW_SELECTOR,
  );
  return (
    <div {...rootAttributes(props)} class={classes(ROOT, props.class)} style={props.style}>
      <table
        class={TABLE_PARTS.table}
        aria-label={props.label}
        aria-rowcount={virtual() ? props.rows.length + 1 : undefined}
      >
        <thead>
          <tr class={TABLE_PARTS.row}>
            <For each={props.columns}>
              {(column) => {
                const direction = () => columnSort(props.sort, column.key);
                return (
                  // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the column's label is its text, or its button's, behind Show
                  <th
                    scope="col"
                    aria-sort={direction()}
                    class={classes(TABLE_PARTS.header, end(column.align))}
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
            when={props.rows.length > 0 || props.empty === undefined}
            fallback={
              <tr class={TABLE_PARTS.row}>
                <td class={TABLE_PARTS.empty} colspan={props.columns.length}>
                  {props.empty}
                </td>
              </tr>
            }
          >
            <Show when={virtual() && drawn.before() > 0}>
              <tr aria-hidden="true" class="acme-table__spacer">
                {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                <td colspan={props.columns.length} style={{ height: `${drawn.before()}px` }} />
              </tr>
            </Show>
            <For each={drawn.items()}>
              {(row, rowIndex) => (
                <tr
                  aria-rowindex={virtual() ? drawn.start() + rowIndex() + 2 : undefined}
                  class={TABLE_PARTS.row}
                >
                  <For each={props.columns}>
                    {(column, index) => (
                      <td class={classes(TABLE_PARTS.cell, end(column.align))}>
                        {row.cells[index()]}
                      </td>
                    )}
                  </For>
                </tr>
              )}
            </For>
            <Show when={virtual() && drawn.after() > 0}>
              <tr aria-hidden="true" class="acme-table__spacer">
                {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                <td colspan={props.columns.length} style={{ height: `${drawn.after()}px` }} />
              </tr>
            </Show>
          </Show>
        </tbody>
      </table>
    </div>
  );
}
