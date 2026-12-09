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

/** Table's props in every framework, short of event handlers. */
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
  /** Pins the header row while scrolling vertically. */
  stickyHeader?: boolean;
  /** Pins the first column while scrolling horizontally. */
  stickyFirstColumn?: boolean;
  /** Adds column width resize handles on pointer clients. */
  resizableColumns?: boolean;
  /** Accessible name for pointer column resize handles. */
  resizeColumnLabel?: string;
  /** Enables row selection checkboxes and a select-all header checkbox. */
  selectable?: boolean;
  /** Controlled list of selected row IDs. */
  selectedRows?: readonly string[];
  /** Accessible name for the header select-all checkbox. */
  selectAllLabel?: string;
  /** Accessible name for a row selection checkbox. */
  selectRowLabel?: string;
  /** 1-based current page when paginated. */
  page?: number;
  /** Rows per page; enables the integrated Pagination footer. */
  pageSize?: number;
  /** Total row count for server-side pagination (when omitted, slices `rows` client-side). */
  totalRows?: number;
};

export const TABLE_MIN_COLUMN_WIDTH = 72;
export const TABLE_MAX_COLUMN_WIDTH = 640;

export function clampColumnWidth(width: number): number {
  return Math.max(TABLE_MIN_COLUMN_WIDTH, Math.min(TABLE_MAX_COLUMN_WIDTH, Math.round(width)));
}

export function paginatedTableRows(
  rows: readonly TableRow[],
  page: number | undefined,
  pageSize: number | undefined,
  totalRows: number | undefined,
): { rows: readonly TableRow[]; page: number; pageCount: number } {
  if (!pageSize || pageSize <= 0) {
    return { rows, page: 1, pageCount: 1 };
  }
  const total = totalRows ?? rows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.max(1, Math.min(pageCount, page ?? 1));
  if (totalRows !== undefined) {
    return { rows, page: current, pageCount };
  }
  const start = (current - 1) * pageSize;
  return { rows: rows.slice(start, start + pageSize), page: current, pageCount };
}

export function tableSelectAllState(
  visibleRows: readonly TableRow[],
  selectedRows: readonly string[] | undefined,
): { checked: boolean; indeterminate: boolean } {
  if (visibleRows.length === 0 || !selectedRows || selectedRows.length === 0) {
    return { checked: false, indeterminate: false };
  }
  const selected = new Set(selectedRows);
  let count = 0;
  for (const row of visibleRows) {
    if (selected.has(row.id)) count++;
  }
  if (count === 0) return { checked: false, indeterminate: false };
  if (count === visibleRows.length) return { checked: true, indeterminate: false };
  return { checked: false, indeterminate: true };
}

export function toggleTableRowSelection(
  selectedRows: readonly string[] | undefined,
  id: string,
): string[] {
  const current = selectedRows ?? [];
  return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
}

export function toggleAllTableRows(
  visibleRows: readonly TableRow[],
  selectedRows: readonly string[] | undefined,
): string[] {
  const current = new Set(selectedRows ?? []);
  const allSelected = visibleRows.length > 0 && visibleRows.every((row) => current.has(row.id));
  if (allSelected) {
    for (const row of visibleRows) current.delete(row.id);
  } else {
    for (const row of visibleRows) current.add(row.id);
  }
  return [...current];
}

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
  select: "acme-table__select",
  resize: "acme-table__resize",
  footer: "acme-table__footer",
  stickyHeader: "acme-table--sticky-header",
  stickyFirstColumn: "acme-table--sticky-first-column",
  rowSelected: "acme-table__row--selected",
} as const;
