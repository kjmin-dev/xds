import {
  classes,
  columnSort,
  createRowScroller,
  isVirtualTable,
  nextSort,
  rootAttributes,
  rootPart,
  sortIcon,
  TABLE_PARTS,
  type TableBaseProps,
  type TableSort,
} from "@acme/ui-core";
import { useRef, useState } from "react";
import { Icon } from "./Icon.tsx";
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
  };

const TABLE_ROW_SELECTOR = `tr.${TABLE_PARTS.row}`;

/**
 * Rows of data under a row of column headers, to read and compare across. The header of a
 * sortable column is a button that asks for the rows sorted by it, ascending first and then the
 * other way, and the header they are sorted by says so with `aria-sort` and an arrow. The rows
 * are shown in the order given. Where the columns do not fit, the table scrolls sideways.
 */
export function Table(props: TableProps) {
  const { label, columns, rows, sort, empty, onSortChange, className, style } = props;
  const virtual = isVirtualTable(rows);
  const [scroller] = useState(() => createRowScroller({ rowHeight: 40, followAncestor: true }));
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const drawn = useVirtualRows(
    scroller,
    virtual,
    rows,
    true,
    () => bodyRef.current,
    TABLE_ROW_SELECTOR,
  );
  return (
    <div {...rootAttributes(props)} className={classes(rootPart("Table"), className)} style={style}>
      <table
        className={TABLE_PARTS.table}
        aria-label={label}
        aria-rowcount={virtual ? rows.length + 1 : undefined}
      >
        <thead>
          <tr className={TABLE_PARTS.row}>
            {columns.map((column) => {
              const direction = columnSort(sort, column.key);
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={direction}
                  className={classes(TABLE_PARTS.header, column.align === "end" && TABLE_PARTS.end)}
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
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody ref={bodyRef}>
          {rows.length === 0 && empty !== undefined ? (
            <tr className={TABLE_PARTS.row}>
              <td className={TABLE_PARTS.empty} colSpan={columns.length}>
                {empty}
              </td>
            </tr>
          ) : (
            <>
              {virtual && drawn.before > 0 ? (
                <tr aria-hidden="true" className="acme-table__spacer">
                  {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                  <td colSpan={columns.length} style={{ height: `${drawn.before}px` }} />
                </tr>
              ) : null}
              {drawn.items.map((row, rowIndex) => (
                <tr
                  key={row.id}
                  aria-rowindex={virtual ? drawn.start + rowIndex + 2 : undefined}
                  className={TABLE_PARTS.row}
                >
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
              ))}
              {virtual && drawn.after > 0 ? (
                <tr aria-hidden="true" className="acme-table__spacer">
                  {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- aria-hidden virtual-row spacer cell */}
                  <td colSpan={columns.length} style={{ height: `${drawn.after}px` }} />
                </tr>
              ) : null}
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}
