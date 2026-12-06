import { arrowDown, arrowUp, arrowUpDown, type IconGlyph } from "@acme/tokens/icons";

/** A column of a Table. */
export type TableColumn = {
  /** Names the column, for `sort`. */
  key: string;
  /** The column's header. */
  label: string;
  /** `end` for numbers, so that their digits line up. `start` unless set. */
  align?: "start" | "end";
  /** Its header is a button that asks for the rows sorted by it, through `onSortChange`. */
  sortable?: boolean;
};

/** A row of a Table: its values, one for each column, in the columns' order. */
export type TableRow = {
  /** Tells the row from the others. */
  id: string;
  cells: readonly string[];
};

export type SortDirection = "ascending" | "descending";

/** The column the rows are sorted by, by its `key`, and in which order. */
export type TableSort = { column: string; direction: SortDirection };

/** Table's props in every framework, short of `onSortChange`. */
export type TableBaseProps = {
  /** Names the table for assistive technology. */
  label: string;
  columns: readonly TableColumn[];
  /** Shown in the order given: the table does not sort them. */
  rows: readonly TableRow[];
  /** The column the app sorted the rows by, which its header shows. */
  sort?: TableSort | undefined;
  /** Said in the table while it has no rows. */
  empty?: string;
};

/**
 * The sort a press on a sortable column's header asks for: ascending, or the other way for
 * the column the rows are sorted by already.
 */
export function nextSort(sort: TableSort | undefined, column: string): TableSort {
  return {
    column,
    direction:
      sort?.column === column && sort.direction === "ascending" ? "descending" : "ascending",
  };
}

/** The order of a column's rows, or none for a column they are not sorted by. */
export function columnSort(sort: TableSort | undefined, column: string): SortDirection | undefined {
  return sort?.column === column ? sort.direction : undefined;
}

/**
 * The arrow at the end of a sortable column's header: up while the rows are sorted ascending
 * by it, down while descending, and both ways while they are sorted by another column.
 */
export function sortIcon(direction: SortDirection | undefined): IconGlyph {
  return direction === "ascending" ? arrowUp : direction === "descending" ? arrowDown : arrowUpDown;
}

/**
 * The classes of a Table's parts beside its root, `acme-table`, the frame that scrolls sideways
 * when the columns do not fit: the `<table>`, a header cell, the button of a sortable one, a
 * row, a cell, and the cell that says the table is empty. A cell of a column aligned to the end
 * takes `end` too.
 */
export const TABLE_PARTS = {
  table: "acme-table__table",
  header: "acme-table__header",
  sort: "acme-table__sort",
  row: "acme-table__row",
  cell: "acme-table__cell",
  empty: "acme-table__empty",
  end: "acme-table__cell--end",
} as const;
