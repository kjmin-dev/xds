import {
  arrowDown,
  arrowUp,
  arrowUpDown,
  chevronDown,
  chevronRight,
  type IconGlyph,
} from "@acme/tokens/icons";
import { type CompositionKey, isCompositionKey } from "./composition.ts";
import { foldText } from "./fold-text.ts";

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
  /** Puts a filter over this column, or with `false` leaves it out of a `filterable` table. */
  filterable?: boolean;
  /** Lets its cells be edited, or with `false` leaves them out of an `editable` table. */
  editable?: boolean;
  /** With `false` the column cannot be hidden through `columnToggle`. */
  hideable?: boolean;
  /**
   * The app draws its cells, through the table's `renderCell`. The rows still give their text,
   * which the table filters and names a row by. The table does not edit such a cell.
   */
  custom?: boolean;
  /** The least the column takes, in pixels, where its cells ask for less than they are read in. */
  minWidth?: number;
};

/** A row of a Table: its values, one for each column, in the columns' order. */
export type TableRow = {
  /** Tells the row from the others. */
  id: string;
  cells: readonly string[];
  /** Optional expanded detail content shown when the row is expanded. */
  details?: string;
};

export type SortDirection = "ascending" | "descending";

/** The column the rows are sorted by, by its `key`, and in which order. */
export type TableSort = { column: string; direction: SortDirection };

/** An active filter query on a single column. */
export type TableFilter = { column: string; value: string };

/** A cell of a `custom` column, for the app to draw: which one it is, and its text in the row. */
export type TableCell = { rowId: string; column: string; value: string };

/** Payload emitted when an inline cell edit is committed. */
export type TableCellEdit = { rowId: string; column: string; value: string };

/** A visible column paired with its original index in `columns` / `row.cells`. */
export type VisibleTableColumn = { column: TableColumn; index: number };

/** A group of rows sharing a value in the `groupBy` column. */
export type TableRowGroup = { key: string; rows: TableRow[] };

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
  /** Enables expandable detail rows for rows that define `details`. */
  expandable?: boolean;
  /** Controlled list of expanded row IDs. */
  expandedRows?: readonly string[];
  /** Accessible name for expanding a row. */
  expandRowLabel?: string;
  /** Accessible name for collapsing a row. */
  collapseRowLabel?: string;
  /** Puts a filter over each column that does not say otherwise itself. */
  filterable?: boolean;
  /** Controlled list of active per-column filters. */
  filters?: readonly TableFilter[];
  /** Accessible name prefix for per-column filter inputs. */
  filterColumnLabel?: string;
  /** Shows a column visibility toggle toolbar above the table. */
  columnToggle?: boolean;
  /** Controlled list of hidden column keys. */
  hiddenColumns?: readonly string[];
  /** Accessible name and label for the column visibility toolbar. */
  columnsLabel?: string;
  /** Column key used to group visible rows under labeled group headers. */
  groupBy?: string;
  /** Lets the cells of each column that does not say otherwise itself be edited. */
  editable?: boolean;
  /** Accessible name prefix for editable cells and inline editors. */
  editCellLabel?: string;
};

export const TABLE_MIN_COLUMN_WIDTH = 72;
export const TABLE_MAX_COLUMN_WIDTH = 640;

/** 1 where a header gets wider toward the right, and -1 where it does toward the left. */
export function columnGrowth(header: Element): 1 | -1 {
  return getComputedStyle(header).direction === "rtl" ? -1 : 1;
}

export function clampColumnWidth(width: number): number {
  return Math.max(TABLE_MIN_COLUMN_WIDTH, Math.min(TABLE_MAX_COLUMN_WIDTH, Math.round(width)));
}

/**
 * The widths of a header, and with it of its column: what it was dragged to, or the least it
 * says it takes.
 */
export function tableColumnStyle(
  column: TableColumn,
  dragged: number | undefined,
): { width?: string; "min-width": string } | undefined {
  if (dragged) return { width: `${dragged}px`, "min-width": `${dragged}px` };
  return column.minWidth === undefined ? undefined : { "min-width": `${column.minWidth}px` };
}

/** Whether a column has what a flag turns on: what it says itself wins over what the table says. */
export function tableColumnHas(
  column: TableColumn,
  flag: "editable" | "filterable",
  table: boolean | undefined,
): boolean {
  if (flag === "editable" && column.custom) return false;
  return column[flag] ?? table ?? false;
}

/**
 * The column whose cells hold the button of a row that can be pressed: the first that holds no
 * button of the table's already, and one of text before one the app draws, which may hold a
 * control of its own. Without such a column a row cannot be pressed.
 */
export function tablePressColumn(
  columns: readonly VisibleTableColumn[],
  editable: boolean | undefined,
): string | undefined {
  const free = columns.filter(({ column }) => !tableColumnHas(column, "editable", editable));
  return (free.find(({ column }) => !column.custom) ?? free[0])?.column.key;
}

// What takes a click for itself, and the cells around the table's own controls, which are easily
// missed by a little.
const TAKES_CLICK =
  'a[href], button, input, select, textarea, label, summary, [role="button"], [contenteditable], .acme-table__select, .acme-table__expand';

/**
 * Whether a click that reached a row presses it: not one on a control in it, nor one from an
 * overlay such a control opened, nor the end of a drag that selected text.
 */
export function pressesTableRow(row: Element, event: Event): boolean {
  const { target } = event;
  if (event.defaultPrevented || !(target instanceof Element) || !row.contains(target)) return false;
  const taken = target.closest(TAKES_CLICK);
  if (taken && row.contains(taken)) return false;
  const selection = getSelection();
  return !selection || selection.isCollapsed || !row.contains(selection.anchorNode);
}

/** The columns that `columnToggle` lists. */
export function hideableTableColumns(columns: readonly TableColumn[]): TableColumn[] {
  return columns.filter((column) => column.hideable !== false);
}

/**
 * What a key does in the field of a cell being edited, or `undefined` where it is the field's own
 * or the input method's.
 */
export function tableEditKey(
  event: CompositionKey & { readonly key: string },
): "commit" | "cancel" | undefined {
  if (isCompositionKey(event)) return undefined;
  return event.key === "Enter" ? "commit" : event.key === "Escape" ? "cancel" : undefined;
}

/**
 * Once an edit that a key ended is drawn: puts the focus on the button that is back in the field's
 * place. Whatever the app gave the focus to meanwhile, such as a dialog, keeps it.
 */
export function focusEditedCell(cell: Element | null | undefined): void {
  const active = document.activeElement;
  if (active && active !== document.body) return;
  cell?.querySelector<HTMLElement>(`.${TABLE_PARTS.cellBtn}`)?.focus();
}

export function visibleTableColumns(
  columns: readonly TableColumn[],
  hiddenColumns: readonly string[] | undefined,
): VisibleTableColumn[] {
  if (!hiddenColumns || hiddenColumns.length === 0) {
    return columns.map((column, index) => ({ column, index }));
  }
  const hidden = new Set(hiddenColumns);
  const visible: VisibleTableColumn[] = [];
  for (let index = 0; index < columns.length; index++) {
    const column = columns[index];
    if (column && !hidden.has(column.key)) {
      visible.push({ column, index });
    }
  }
  return visible;
}

/** The rows whose cells hold what is typed over their columns, compared as a Combobox's options are. */
export function filterTableRows(
  rows: readonly TableRow[],
  columns: readonly TableColumn[],
  filters: readonly TableFilter[] | undefined,
): readonly TableRow[] {
  if (!filters || filters.length === 0) return rows;
  const active: { index: number; query: string }[] = [];
  for (const filter of filters) {
    const query = foldText(filter.value);
    if (!query) continue;
    const index = columns.findIndex((column) => column.key === filter.column);
    if (index !== -1) active.push({ index, query });
  }
  if (active.length === 0) return rows;
  return rows.filter((row) =>
    active.every(({ index, query }) => foldText(row.cells[index] ?? "").includes(query)),
  );
}

export function groupTableRows(
  rows: readonly TableRow[],
  columns: readonly TableColumn[],
  groupBy: string | undefined,
): TableRowGroup[] {
  if (!groupBy) return [];
  const index = columns.findIndex((column) => column.key === groupBy);
  if (index === -1) return [];
  const groups = new Map<string, TableRow[]>();
  for (const row of rows) {
    const key = row.cells[index] ?? "";
    const existing = groups.get(key);
    if (existing) existing.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.entries()].map(([key, groupRows]) => ({ key, rows: groupRows }));
}

export function toggleExpandedRow(
  expandedRows: readonly string[] | undefined,
  id: string,
): string[] {
  const current = expandedRows ?? [];
  return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
}

export function toggleHiddenColumn(
  hiddenColumns: readonly string[] | undefined,
  key: string,
): string[] {
  const current = hiddenColumns ?? [];
  return current.includes(key) ? current.filter((item) => item !== key) : [...current, key];
}

export function setTableFilter(
  filters: readonly TableFilter[] | undefined,
  column: string,
  value: string,
): TableFilter[] {
  const current = filters ?? [];
  if (value === "") {
    return current.filter((item) => item.column !== column);
  }
  const exists = current.some((item) => item.column === column);
  if (exists) {
    return current.map((item) => (item.column === column ? { column, value } : item));
  }
  return [...current, { column, value }];
}

export function tableFilterValue(
  filters: readonly TableFilter[] | undefined,
  column: string,
): string {
  return filters?.find((item) => item.column === column)?.value ?? "";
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

/** The chevron on an expandable row's toggle button: down when expanded, right when collapsed. */
export function expandIcon(expanded: boolean): IconGlyph {
  return expanded ? chevronDown : chevronRight;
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
  rowPressable: "acme-table__row--pressable",
  rowBtn: "acme-table__row-btn",
  cell: "acme-table__cell",
  empty: "acme-table__empty",
  end: "acme-table__cell--end",
  select: "acme-table__select",
  resize: "acme-table__resize",
  footer: "acme-table__footer",
  stickyHeader: "acme-table--sticky-header",
  stickyFirstColumn: "acme-table--sticky-first-column",
  rowSelected: "acme-table__row--selected",
  toolbar: "acme-table__toolbar",
  toolbarLabel: "acme-table__toolbar-label",
  columnToggle: "acme-table__column-toggle",
  filterRow: "acme-table__filter-row",
  filterCell: "acme-table__filter-cell",
  filterInput: "acme-table__filter-input",
  expand: "acme-table__expand",
  expandBtn: "acme-table__expand-btn",
  detailRow: "acme-table__detail-row",
  detailCell: "acme-table__detail-cell",
  groupRow: "acme-table__group-row",
  groupCell: "acme-table__group-cell",
  cellBtn: "acme-table__cell-btn",
  cellInput: "acme-table__cell-input",
} as const;
