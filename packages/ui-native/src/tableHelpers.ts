import { foldText } from "./foldText.ts";

// Pure Table DataGrid helpers kept separate from React Native imports so Node unit tests
// can exercise filtering, grouping, column visibility, and row expansion directly.

export type TableColumnSpec = {
  /** Names the column, for `sort`, `filters`, `hiddenColumns`, `columnOrder`, `groupBy`, and `onCellEdit`. */
  key: string;
  /** The column's header. */
  label: string;
  /** `end` for numbers, so that their digits line up. `start` unless set. */
  align?: "start" | "end";
  /** Its header is a button that asks for the rows sorted by it, through `onSortChange`. */
  sortable?: boolean;
  /** Whether the column has a filter, whatever the table's `filterable` says, which it takes unless set. */
  filterable?: boolean;
  /** Whether its cells can be edited, whatever the table's `editable` says, which it takes unless set. */
  editable?: boolean;
  /** `false` for a column that cannot be hidden through `columnToggle`. */
  hideable?: boolean;
  /**
   * The app draws its cells, through the table's `renderCell`. The rows still give their text,
   * which the table filters, names a row by and sizes the column for. The table does not edit
   * such a cell.
   */
  custom?: boolean;
  /** The least the column takes, where its texts say too little of what `renderCell` draws. */
  minWidth?: number;
};

/** A row of a Table: its values, one for each column, in the columns' order. */
export type TableRowSpec = {
  id: string;
  cells: readonly string[];
  /** Detail text shown below the row when `expandable` is on and the row is expanded. */
  details?: string;
};

/** A per-column filter query. */
export type TableFilterSpec = { column: string; value: string };

/** A cell of a `custom` column, for the app to draw: which one it is, and its text in the row. */
export type TableCellSpec = { rowId: string; column: string; value: string };

/** Emitted when an inline cell edit is committed. */
export type TableCellEditSpec = { rowId: string; column: string; value: string };

export type IndexedColumn<T extends TableColumnSpec = TableColumnSpec> = {
  column: T;
  index: number;
};

export type TableRowGroup<R extends TableRowSpec = TableRowSpec> = {
  key: string;
  rows: R[];
};

/** Whether the table edits the cells of a column: never those the app draws. */
export function editsColumn(column: TableColumnSpec, table: boolean): boolean {
  return !column.custom && (column.editable ?? table);
}

/**
 * The column whose cells are the button of a row that can be pressed: the first the table does
 * not edit, and one of text before one the app draws, which may hold a control of its own.
 * Without such a column a row cannot be pressed.
 */
export function pressColumn(
  columns: readonly IndexedColumn[],
  editable: boolean,
): string | undefined {
  const free = columns.filter(({ column }) => !editsColumn(column, editable));
  return (free.find(({ column }) => !column.custom) ?? free[0])?.column.key;
}

/** The columns in the order a person gave them, those that `order` does not name after the rest. */
function orderedTableColumns<T extends TableColumnSpec>(
  columns: readonly T[],
  order: readonly string[] | undefined,
): IndexedColumn<T>[] {
  const all = columns.map((column, index) => ({ column, index }));
  if (!order || order.length === 0) return all;
  const places = new Map(order.map((key, place) => [key, place]));
  const place = ({ column }: IndexedColumn<T>) => places.get(column.key) ?? order.length;
  // A sort keeps those of one place, which are the columns without one, as they were.
  return all.sort((a, b) => place(a) - place(b));
}

/**
 * Returns the columns not hidden by `hiddenColumns`, in the order of `columnOrder`, each with its
 * index in `columns`, which is that of its cell in a row.
 */
export function visibleTableColumns<T extends TableColumnSpec>(
  columns: readonly T[],
  hiddenColumns: readonly string[] | undefined,
  columnOrder?: readonly string[],
): IndexedColumn<T>[] {
  const ordered = orderedTableColumns(columns, columnOrder);
  if (!hiddenColumns || hiddenColumns.length === 0) return ordered;
  const hidden = new Set(hiddenColumns);
  return ordered.filter(({ column }) => !hidden.has(column.key));
}

/**
 * The keys of all columns once the visible one at the place `from` has moved to the place `to`
 * among the visible ones. A hidden column keeps its place.
 */
export function moveTableColumn(
  columns: readonly TableColumnSpec[],
  hiddenColumns: readonly string[] | undefined,
  columnOrder: readonly string[] | undefined,
  from: number,
  to: number,
): string[] {
  const keys = visibleTableColumns(columns, hiddenColumns, columnOrder).map(
    ({ column }) => column.key,
  );
  const visible = new Set(keys);
  const [moved] = keys.splice(from, 1);
  if (moved !== undefined) keys.splice(to, 0, moved);
  let next = 0;
  return orderedTableColumns(columns, columnOrder).map(({ column }) =>
    visible.has(column.key) ? (keys[next++] ?? column.key) : column.key,
  );
}

/** The rows whose cells hold what is typed over their columns, compared as a Combobox's options are. */
export function filterTableRows<R extends TableRowSpec>(
  columns: readonly TableColumnSpec[],
  rows: readonly R[],
  filters: readonly TableFilterSpec[] | undefined,
): readonly R[] {
  if (!filters || filters.length === 0) return rows;
  const active: { index: number; query: string }[] = [];
  for (const filter of filters) {
    const query = foldText(filter.value);
    if (!query) continue;
    const index = columns.findIndex((c) => c.key === filter.column);
    if (index !== -1) active.push({ index, query });
  }
  if (active.length === 0) return rows;
  return rows.filter((row) =>
    active.every(({ index, query }) => foldText(row.cells[index] ?? "").includes(query)),
  );
}

/** Updates or removes a column filter entry, returning a fresh array. */
export function upsertTableFilter(
  filters: readonly TableFilterSpec[] | undefined,
  column: string,
  value: string,
): TableFilterSpec[] {
  const current = filters ?? [];
  const next = current.filter((item) => item.column !== column);
  if (value.length > 0) next.push({ column, value });
  return next;
}

/** Toggles an ID or key in a string array, returning a fresh array. */
export function toggleStringItem(list: readonly string[] | undefined, item: string): string[] {
  const current = list ?? [];
  return current.includes(item) ? current.filter((entry) => entry !== item) : [...current, item];
}

/** Groups rows by the value of the `groupBy` column, preserving first-seen group order. */
export function groupTableRows<R extends TableRowSpec>(
  columns: readonly TableColumnSpec[],
  rows: readonly R[],
  groupBy: string | undefined,
): TableRowGroup<R>[] | null {
  if (!groupBy) return null;
  const colIndex = columns.findIndex((c) => c.key === groupBy);
  if (colIndex === -1) return null;
  const groups = new Map<string, R[]>();
  for (const row of rows) {
    const key = row.cells[colIndex] ?? "";
    const bucket = groups.get(key);
    if (bucket) {
      bucket.push(row);
    } else {
      groups.set(key, [row]);
    }
  }
  return [...groups.entries()].map(([key, groupedRows]) => ({ key, rows: groupedRows }));
}

/**
 * The rows of a page, counted from 1, and how many pages there are. With `totalRows` the app
 * holds one page at a time, and its rows are shown as they are. A page past the last is the last.
 */
export function tablePage<R extends TableRowSpec>(
  rows: readonly R[],
  {
    page,
    pageSize,
    totalRows,
  }: { page: number; pageSize: number | undefined; totalRows: number | undefined },
): { rows: readonly R[]; page: number; pageCount: number } {
  if (!pageSize || pageSize <= 0) return { rows, page: 1, pageCount: 1 };
  const pageCount = Math.max(1, Math.ceil((totalRows ?? rows.length) / pageSize));
  const shown = Math.max(1, Math.min(pageCount, page));
  return {
    rows: totalRows === undefined ? rows.slice((shown - 1) * pageSize, shown * pageSize) : rows,
    page: shown,
    pageCount,
  };
}

/** Whether all of the rows shown are selected, or some of them, for the checkbox of them all. */
export function selectionState(
  rows: readonly TableRowSpec[],
  selected: ReadonlySet<string>,
): { all: boolean; some: boolean } {
  const count = rows.filter((row) => selected.has(row.id)).length;
  return { all: count > 0 && count === rows.length, some: count > 0 && count < rows.length };
}

/**
 * The selection after a press on the checkbox of all rows: with every row shown, or without them
 * once they all are in it. What is selected on other pages stays.
 */
export function toggleAllRows(
  rows: readonly TableRowSpec[],
  selected: readonly string[] | undefined,
): string[] {
  const next = new Set(selected);
  const { all } = selectionState(rows, next);
  for (const { id } of rows) {
    if (all) next.delete(id);
    else next.add(id);
  }
  return [...next];
}
