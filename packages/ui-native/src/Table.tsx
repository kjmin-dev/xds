import {
  arrowDown,
  arrowUp,
  arrowUpDown,
  chevronDown,
  chevronRight,
  slidersHorizontal,
} from "@acme/tokens/icons";
import { memo, useMemo, useState } from "react";
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";
import { Checkbox } from "./Checkbox.tsx";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { useLatest } from "./motion.ts";
import { Pagination } from "./Pagination.tsx";
import {
  filterTableRows,
  groupTableRows,
  type IndexedColumn,
  type TableCellEditSpec,
  type TableColumnSpec,
  type TableFilterSpec,
  type TableRowSpec,
  toggleStringItem,
  upsertTableFilter,
  visibleTableColumns,
} from "./tableHelpers.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type TableColumn = TableColumnSpec;

/** A row of a Table: its values, one for each column, in the columns' order. */
export type TableRow = TableRowSpec;

/** A per-column filter query. */
export type TableFilter = TableFilterSpec;

/** Emitted when an inline cell edit is committed. */
export type TableCellEdit = TableCellEditSpec;

export type SortDirection = "ascending" | "descending";

/** The column the rows are sorted by, by its `key`, and in which order. */
export type TableSort = { column: string; direction: SortDirection };

export type TableProps = {
  /** Names the table for a screen reader. */
  label: string;
  columns: readonly TableColumn[];
  /** Shown in the order given: the table does not sort them. */
  rows: readonly TableRow[];
  /** The column the app sorted the rows by, which its header shows. */
  sort?: TableSort | undefined;
  /**
   * Called with the sort a press on a sortable column's header asks for: ascending, or the other
   * way for the column the rows are sorted by already. The app sorts the rows.
   */
  onSortChange?: (sort: TableSort) => void;
  /** Said in the table while it has no rows. */
  empty?: string;
  /** Said after the name of a column sorted ascending: `sortedAscending` of `Labels` unless set. */
  ascendingLabel?: string;
  /** Said after the name of a column sorted descending: `sortedDescending` of `Labels`. */
  descendingLabel?: string;
  /** Pins the header row when scrolling vertically. */
  stickyHeader?: boolean;
  /** Pins the first column when scrolling horizontally. */
  stickyFirstColumn?: boolean;
  /** Enables row multi-selection checkboxes. */
  selectable?: boolean;
  /** Controlled list of selected row IDs. */
  selectedRows?: readonly string[];
  /** Accessible name for the select-all checkbox. */
  selectAllLabel?: string;
  /** Accessible name for a row selection checkbox. */
  selectRowLabel?: string;
  /** Called with updated selected row IDs when `selectable` is on. */
  onSelectedRowsChange?: (ids: string[]) => void;
  /** 1-based current page when paginated. */
  page?: number;
  /** Rows per page; enables the integrated Pagination footer. */
  pageSize?: number;
  /** Total row count for server-side pagination. */
  totalRows?: number;
  /** Called with the 1-based page number when paginated. */
  onPageChange?: (page: number) => void;
  /** Enables expandable row details for rows with `details`. */
  expandable?: boolean;
  /** Controlled list of expanded row IDs. */
  expandedRows?: readonly string[];
  /** Called with updated expanded row IDs when `expandable` is on. */
  onExpandedRowsChange?: (ids: string[]) => void;
  /** Accessible name for expanding a row: `expandRow` of `Labels` unless set. */
  expandRowLabel?: string;
  /** Accessible name for collapsing a row: `collapseRow` of `Labels` unless set. */
  collapseRowLabel?: string;
  /** Enables per-column filter inputs below the header row. */
  filterable?: boolean;
  /** Controlled list of active per-column filters. */
  filters?: readonly TableFilter[];
  /** Called with updated column filters when `filterable` is on. */
  onFiltersChange?: (filters: TableFilter[]) => void;
  /** Accessible name prefix for column filter inputs: `filterColumn` of `Labels` unless set. */
  filterColumnLabel?: string;
  /** Enables a toolbar control to show or hide hideable columns. */
  columnToggle?: boolean;
  /** Controlled list of hidden column keys. */
  hiddenColumns?: readonly string[];
  /** Called with updated hidden column keys when `columnToggle` is on. */
  onHiddenColumnsChange?: (keys: string[]) => void;
  /** Label for the column visibility toggle: `columns` of `Labels` unless set. */
  columnsLabel?: string;
  /** Column key used to group visible rows under labeled group headers. */
  groupBy?: string;
  /** Enables inline cell editing on editable columns. */
  editable?: boolean;
  /** Called when an inline cell edit is committed. */
  onCellEdit?: (edit: TableCellEdit) => void;
  /** Accessible name prefix for editable cells: `editCell` of `Labels` unless set. */
  editCellLabel?: string;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/** The sort a press on a column's header asks for. The same as the web libraries' `nextSort`. */
export function nextSort(sort: TableSort | undefined, column: string): TableSort {
  return {
    column,
    direction:
      sort?.column === column && sort.direction === "ascending" ? "descending" : "ascending",
  };
}

/**
 * How much of the width each column takes: as many characters as its longest word, in a cell
 * or in its header with a sortable header's arrow, and four more for its padding. A column is
 * never narrower than its longest word, as the browser lays out a table, so no word breaks;
 * what does not fit on the line wraps between words.
 */
function longestWordLength(text: string): number {
  let max = 0;
  let current = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 32) {
      if (current > max) max = current;
      current = 0;
    } else {
      current += 1;
    }
  }
  return current > max ? current : max;
}

export function columnWeights(
  columns: readonly TableColumn[],
  rows: readonly TableRow[],
): number[] {
  return columns.map((column, index) => {
    let max = column.label.length + (column.sortable ? 2 : 0);
    for (let r = 0; r < rows.length; r++) {
      const cell = rows[r]?.cells[index];
      if (cell) {
        const len = longestWordLength(cell);
        if (len > max) max = len;
      }
    }
    return max + 4;
  });
}

type EditingCell = {
  rowId: string;
  column: string;
  original: string;
  draft: string;
};

/**
 * Rows of data under a row of column headers, to read and compare across. The columns share
 * the width by their longest text, and a cell's text wraps. The header of a sortable column is a
 * button that asks for the rows sorted by it, ascending first and then the other way; the header
 * they are sorted by shows an arrow, and a screen reader hears the order after its name. The rows
 * are shown in the order given.
 */
export function Table({
  label,
  columns,
  rows,
  sort,
  onSortChange,
  empty,
  ascendingLabel,
  descendingLabel,
  stickyHeader = false,
  stickyFirstColumn = false,
  selectable = false,
  selectedRows,
  selectAllLabel,
  selectRowLabel,
  onSelectedRowsChange,
  page,
  pageSize,
  totalRows,
  onPageChange,
  expandable = false,
  expandedRows,
  onExpandedRowsChange,
  expandRowLabel,
  collapseRowLabel,
  filterable = false,
  filters,
  onFiltersChange,
  filterColumnLabel,
  columnToggle = false,
  hiddenColumns,
  onHiddenColumnsChange,
  columnsLabel,
  groupBy,
  editable = false,
  onCellEdit,
  editCellLabel,
  style,
}: TableProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const [internalPage, setInternalPage] = useState(1);
  const [internalExpandedRows, setInternalExpandedRows] = useState<string[]>([]);
  const [internalFilters, setInternalFilters] = useState<TableFilter[]>([]);
  const [internalHiddenColumns, setInternalHiddenColumns] = useState<string[]>([]);
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);

  const activeExpandedRows = expandedRows ?? internalExpandedRows;
  const activeFilters = filters ?? internalFilters;
  const activeHiddenColumns = hiddenColumns ?? internalHiddenColumns;

  const visibleColumns = useMemo(
    () => visibleTableColumns(columns, activeHiddenColumns),
    [columns, activeHiddenColumns],
  );
  const filteredRows = useMemo(
    () => (totalRows === undefined ? filterTableRows(columns, rows, activeFilters) : rows),
    [columns, rows, activeFilters, totalRows],
  );

  const total = totalRows ?? filteredRows.length;
  const pageCount = pageSize && pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  const activePage = Math.max(1, Math.min(pageCount, page ?? internalPage));
  const visibleRows =
    pageSize && pageSize > 0 && totalRows === undefined
      ? filteredRows.slice((activePage - 1) * pageSize, activePage * pageSize)
      : filteredRows;

  const groupedRows = useMemo(
    () => groupTableRows(columns, visibleRows, groupBy),
    [columns, visibleRows, groupBy],
  );

  const selectedSet = useMemo(() => new Set(selectedRows ?? []), [selectedRows]);
  const expandedSet = useMemo(() => new Set(activeExpandedRows), [activeExpandedRows]);
  const hiddenSet = useMemo(() => new Set(activeHiddenColumns), [activeHiddenColumns]);
  const filterByColumn = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of activeFilters) map.set(item.column, item.value);
    return map;
  }, [activeFilters]);

  const selectedVisibleCount = visibleRows.filter((row) => selectedSet.has(row.id)).length;
  const allChecked = visibleRows.length > 0 && selectedVisibleCount === visibleRows.length;
  const someChecked = selectedVisibleCount > 0 && selectedVisibleCount < visibleRows.length;

  const resolvedSelectAll = selectAllLabel ?? labels.selectAll;
  const resolvedSelectRow = selectRowLabel ?? labels.selectRow;
  const resolvedExpandRow = expandRowLabel ?? labels.expandRow;
  const resolvedCollapseRow = collapseRowLabel ?? labels.collapseRow;
  const resolvedFilterColumn = filterColumnLabel ?? labels.filterColumn;
  const resolvedColumns = columnsLabel ?? labels.columns;
  const resolvedEditCell = editCellLabel ?? labels.editCell;

  const selectionRef = useLatest({ selectedRows, onSelectedRowsChange });
  const expansionRef = useLatest({
    expandedRows,
    activeExpandedRows,
    onExpandedRowsChange,
  });
  const editRef = useLatest({ editingCell, onCellEdit });

  const toggleAll = () => {
    const next = new Set(selectedRows ?? []);
    if (allChecked) {
      for (const row of visibleRows) next.delete(row.id);
    } else {
      for (const row of visibleRows) next.add(row.id);
    }
    onSelectedRowsChange?.([...next]);
  };

  const toggleRow = (id: string) => {
    const { selectedRows: cur, onSelectedRowsChange: emit } = selectionRef.current;
    emit?.(toggleStringItem(cur, id));
  };

  const toggleExpand = (id: string) => {
    const {
      expandedRows: controlled,
      activeExpandedRows: cur,
      onExpandedRowsChange: emit,
    } = expansionRef.current;
    const next = toggleStringItem(cur, id);
    if (controlled === undefined) setInternalExpandedRows(next);
    emit?.(next);
  };

  const handleFilterChange = (columnKey: string, value: string) => {
    const next = upsertTableFilter(activeFilters, columnKey, value);
    if (filters === undefined) setInternalFilters(next);
    if (page === undefined) setInternalPage(1);
    onFiltersChange?.(next);
  };

  const handleToggleColumn = (columnKey: string) => {
    const next = toggleStringItem(activeHiddenColumns, columnKey);
    if (hiddenColumns === undefined) setInternalHiddenColumns(next);
    onHiddenColumnsChange?.(next);
  };

  const handleStartEdit = (rowId: string, column: string, value: string) => {
    setEditingCell({ rowId, column, original: value, draft: value });
  };

  const handleDraftChange = (draft: string) => {
    setEditingCell((prev) => (prev ? { ...prev, draft } : null));
  };

  const handleCommitEdit = () => {
    const { editingCell: current, onCellEdit: emit } = editRef.current;
    if (!current) return;
    setEditingCell(null);
    if (current.draft !== current.original) {
      emit?.({ rowId: current.rowId, column: current.column, value: current.draft });
    }
  };

  const handlePageChange = (nextPage: number) => {
    if (page === undefined) setInternalPage(nextPage);
    onPageChange?.(nextPage);
  };

  const weights = useMemo(
    () =>
      visibleColumns.map(({ column, index }) => {
        let max = column.label.length + (column.sortable ? 2 : 0);
        for (let r = 0; r < visibleRows.length; r++) {
          const cell = visibleRows[r]?.cells[index];
          if (cell) {
            const len = longestWordLength(cell);
            if (len > max) max = len;
          }
        }
        return max + 4;
      }),
    [visibleColumns, visibleRows],
  );

  const hideableColumns = useMemo(
    () => columns.filter((column) => column.hideable !== false),
    [columns],
  );

  const renderRow = (row: TableRow) => {
    const isEditingRow = editingCell?.rowId === row.id;
    return (
      <Row
        key={row.id}
        row={row}
        columns={visibleColumns}
        weights={weights}
        selectable={selectable}
        selected={selectable && selectedSet.has(row.id)}
        selectRowLabel={resolvedSelectRow}
        onToggle={toggleRow}
        expandable={expandable}
        expanded={expandable && expandedSet.has(row.id)}
        expandRowLabel={resolvedExpandRow}
        collapseRowLabel={resolvedCollapseRow}
        onToggleExpand={toggleExpand}
        editable={editable}
        editCellLabel={resolvedEditCell}
        editingColumn={isEditingRow ? editingCell.column : undefined}
        editingDraft={isEditingRow ? editingCell.draft : ""}
        onStartEdit={handleStartEdit}
        onDraftChange={handleDraftChange}
        onCommitEdit={handleCommitEdit}
      />
    );
  };

  return (
    <View
      role="table"
      aria-label={label}
      accessibilityHint={stickyHeader || stickyFirstColumn ? "Sticky layout enabled" : undefined}
      style={[
        styles.frame,
        { borderColor: colors.tableBorder, backgroundColor: colors.tableBackground },
        style,
      ]}
    >
      {columnToggle && hideableColumns.length > 0 ? (
        <View
          style={[
            styles.toolbar,
            {
              borderBottomColor: colors.tableBorder,
              backgroundColor: colors.tableHeaderBackground,
            },
          ]}
        >
          <Pressable
            role="button"
            aria-label={resolvedColumns}
            aria-expanded={columnMenuOpen}
            onPress={() => setColumnMenuOpen((open) => !open)}
            style={({ pressed }) => [
              styles.toolbarButton,
              {
                borderColor: colors.fieldBorder,
                backgroundColor: colors.fieldBackground,
              },
              pressed && { opacity: 0.7 },
            ]}
          >
            <Icon icon={slidersHorizontal} size="xs" color={colors.tableHeaderText} />
            <Text variant="detail" style={{ color: colors.tableHeaderText }}>
              {resolvedColumns}
            </Text>
          </Pressable>
          {columnMenuOpen ? (
            <View style={styles.columnList}>
              {hideableColumns.map((column) => {
                const visible = !hiddenSet.has(column.key);
                return (
                  <Pressable
                    key={column.key}
                    role="checkbox"
                    aria-checked={visible}
                    aria-label={column.label}
                    onPress={() => handleToggleColumn(column.key)}
                    style={({ pressed }) => [
                      styles.columnChip,
                      {
                        borderColor: visible ? colors.accentDefault : colors.fieldBorder,
                        backgroundColor: visible ? colors.accentSubtle : colors.fieldBackground,
                      },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text
                      variant="detail"
                      style={{ color: visible ? colors.textAccent : colors.tableHeaderText }}
                    >
                      {column.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      ) : null}

      <View role="row" style={[styles.row, { backgroundColor: colors.tableHeaderBackground }]}>
        {expandable ? <View role="columnheader" style={styles.expandCell} /> : null}
        {selectable ? (
          <View role="columnheader" style={styles.selectCell}>
            <Checkbox
              label={resolvedSelectAll}
              checked={allChecked}
              indeterminate={someChecked}
              onChange={toggleAll}
            />
          </View>
        ) : null}
        {visibleColumns.map(({ column }, visibleIndex) => {
          const flex = { flex: weights[visibleIndex] };
          const direction = sort?.column === column.key ? sort.direction : undefined;
          const color = direction ? colors.tableHeaderTextHover : colors.tableHeaderText;
          const end = column.align === "end";
          const title = (
            <Text
              variant="label"
              style={[styles.header, end && styles.end, { color }]}
              numberOfLines={1}
            >
              {column.label}
            </Text>
          );
          if (!column.sortable) {
            return (
              <View key={column.key} role="columnheader" style={[styles.cell, flex]}>
                {title}
              </View>
            );
          }
          const order =
            direction === "ascending"
              ? (ascendingLabel ?? labels.sortedAscending)
              : direction === "descending"
                ? (descendingLabel ?? labels.sortedDescending)
                : undefined;
          return (
            <Pressable
              key={column.key}
              role="button"
              aria-label={order ? `${column.label}, ${order}` : column.label}
              onPress={() => onSortChange?.(nextSort(sort, column.key))}
              style={({ pressed }) => [
                styles.cell,
                flex,
                styles.sortable,
                end && styles.sortableEnd,
                pressed && { opacity: 0.6 },
              ]}
            >
              {title}
              <Icon
                icon={
                  direction === "ascending"
                    ? arrowUp
                    : direction === "descending"
                      ? arrowDown
                      : arrowUpDown
                }
                size="xs"
                color={color}
              />
            </Pressable>
          );
        })}
      </View>

      {filterable ? (
        <View
          role="row"
          style={[
            styles.row,
            styles.divided,
            {
              borderColor: colors.tableBorder,
              backgroundColor: colors.tableHeaderBackground,
            },
          ]}
        >
          {expandable ? <View style={styles.expandCell} /> : null}
          {selectable ? <View style={styles.selectCell} /> : null}
          {visibleColumns.map(({ column }, visibleIndex) => (
            <View key={column.key} style={[styles.filterCell, { flex: weights[visibleIndex] }]}>
              {column.filterable !== false ? (
                <TextInput
                  aria-label={`${resolvedFilterColumn} ${column.label}`}
                  value={filterByColumn.get(column.key) ?? ""}
                  onChangeText={(text) => handleFilterChange(column.key, text)}
                  placeholder={column.label}
                  placeholderTextColor={colors.fieldPlaceholder}
                  style={[
                    styles.filterInput,
                    {
                      borderColor: colors.fieldBorder,
                      backgroundColor: colors.fieldBackground,
                      color: colors.fieldText,
                    },
                  ]}
                />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      {visibleRows.length === 0 && empty !== undefined ? (
        <View role="row" style={[styles.row, styles.divided, { borderColor: colors.tableBorder }]}>
          <Text tone="secondary" style={styles.empty}>
            {empty}
          </Text>
        </View>
      ) : groupedRows ? (
        groupedRows.map((group) => (
          <View key={group.key}>
            <View
              role="row"
              style={[
                styles.groupHeader,
                styles.divided,
                {
                  borderColor: colors.tableBorder,
                  backgroundColor: colors.tableHeaderBackground,
                },
              ]}
            >
              <Text variant="label" style={{ color: colors.tableHeaderText }}>
                {`${group.key} (${group.rows.length})`}
              </Text>
            </View>
            {group.rows.map(renderRow)}
          </View>
        ))
      ) : (
        visibleRows.map(renderRow)
      )}
      {pageSize && pageSize > 0 && pageCount > 1 ? (
        <View style={[styles.footer, { borderTopColor: colors.tableBorder }]}>
          <Pagination count={pageCount} value={activePage} onChange={handlePageChange} />
        </View>
      ) : null}
    </View>
  );
}

type RowProps = {
  row: TableRow;
  columns: readonly IndexedColumn<TableColumn>[];
  weights: readonly number[];
  selectable: boolean;
  selected: boolean;
  selectRowLabel: string;
  onToggle: (id: string) => void;
  expandable: boolean;
  expanded: boolean;
  expandRowLabel: string;
  collapseRowLabel: string;
  onToggleExpand: (id: string) => void;
  editable: boolean;
  editCellLabel: string;
  editingColumn: string | undefined;
  editingDraft: string;
  onStartEdit: (rowId: string, column: string, value: string) => void;
  onDraftChange: (draft: string) => void;
  onCommitEdit: () => void;
};

/** A row: drawn again only when its own cells, state, or the columns change. */
const Row = memo(
  ({
    row,
    columns,
    weights,
    selectable,
    selected,
    selectRowLabel,
    onToggle,
    expandable,
    expanded,
    expandRowLabel,
    collapseRowLabel,
    onToggleExpand,
    editable,
    editCellLabel,
    editingColumn,
    editingDraft,
    onStartEdit,
    onDraftChange,
    onCommitEdit,
  }: RowProps) => {
    const styles = useStyles();
    const colors = useColors();
    const hasDetails = row.details !== undefined && row.details.length > 0;
    const rowTitle = row.cells[0] ?? row.id;

    return (
      <View>
        <View
          role="row"
          style={[
            styles.row,
            styles.divided,
            { borderColor: colors.tableBorder },
            selected && { backgroundColor: colors.tableHeaderBackground },
          ]}
        >
          {expandable ? (
            <View role="cell" style={styles.expandCell}>
              {hasDetails ? (
                <Pressable
                  role="button"
                  aria-expanded={expanded}
                  aria-label={`${expanded ? collapseRowLabel : expandRowLabel} ${rowTitle}`}
                  onPress={() => onToggleExpand(row.id)}
                  style={({ pressed }) => [styles.expandButton, pressed && { opacity: 0.6 }]}
                >
                  <Icon
                    icon={expanded ? chevronDown : chevronRight}
                    size="xs"
                    color={colors.tableHeaderText}
                  />
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {selectable ? (
            <View role="cell" style={styles.selectCell}>
              <Checkbox
                label={`${selectRowLabel} ${rowTitle}`}
                checked={selected}
                onChange={() => onToggle(row.id)}
              />
            </View>
          ) : null}
          {columns.map(({ column, index }, visibleIndex) => {
            const cellValue = row.cells[index] ?? "";
            const isEditable = editable && column.editable !== false;
            const isEditing = isEditable && editingColumn === column.key;
            const end = column.align === "end";
            return (
              <View
                key={column.key}
                role="cell"
                style={[styles.cell, { flex: weights[visibleIndex] }]}
              >
                {isEditing ? (
                  <TextInput
                    aria-label={`${editCellLabel} ${column.label}`}
                    value={editingDraft}
                    onChangeText={onDraftChange}
                    onSubmitEditing={onCommitEdit}
                    onBlur={onCommitEdit}
                    returnKeyType="done"
                    autoFocus
                    style={[
                      styles.editInput,
                      end && styles.end,
                      {
                        borderColor: colors.fieldBorderFocus,
                        backgroundColor: colors.fieldBackground,
                        color: colors.fieldText,
                      },
                    ]}
                  />
                ) : isEditable ? (
                  <Pressable
                    role="button"
                    aria-label={`${editCellLabel} ${column.label}: ${cellValue}`}
                    onPress={() => onStartEdit(row.id, column.key, cellValue)}
                    style={({ pressed }) => [pressed && { opacity: 0.6 }]}
                  >
                    <Text tone="inherit" style={[end && styles.end, { color: colors.tableText }]}>
                      {cellValue}
                    </Text>
                  </Pressable>
                ) : (
                  <Text tone="inherit" style={[end && styles.end, { color: colors.tableText }]}>
                    {cellValue}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
        {expandable && expanded && hasDetails ? (
          <View
            role="row"
            style={[
              styles.detailsRow,
              styles.divided,
              {
                borderColor: colors.tableBorder,
                backgroundColor: colors.tableHeaderBackground,
              },
            ]}
          >
            <Text tone="secondary">{row.details}</Text>
          </View>
        ) : null}
      </View>
    );
  },
);

const useStyles = themed(({ border, font, radius, space }) =>
  StyleSheet.create({
    // A card's corners: a table is a card of rows.
    frame: {
      alignSelf: "stretch",
      overflow: "hidden",
      borderWidth: border.width.thin,
      borderRadius: radius.lg,
    },
    toolbar: {
      borderBottomWidth: border.width.thin,
      paddingHorizontal: space[3],
      paddingVertical: space[2],
      gap: space[2],
    },
    toolbarButton: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
      borderWidth: border.width.thin,
      borderRadius: radius.sm,
      paddingHorizontal: space[2],
      paddingVertical: space[1],
    },
    columnList: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: space[2],
    },
    columnChip: {
      borderWidth: border.width.thin,
      borderRadius: radius.sm,
      paddingHorizontal: space[2],
      paddingVertical: space[1],
    },
    row: { flexDirection: "row" },
    divided: { borderTopWidth: border.width.thin },
    expandCell: {
      width: space[8],
      justifyContent: "center",
      alignItems: "center",
    },
    expandButton: {
      padding: space[1],
      justifyContent: "center",
      alignItems: "center",
    },
    selectCell: {
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: space[2],
      paddingVertical: space[2],
    },
    cell: {
      flex: 1,
      flexBasis: 0,
      justifyContent: "center",
      paddingHorizontal: space[3],
      paddingVertical: space[2],
    },
    filterCell: {
      flex: 1,
      flexBasis: 0,
      justifyContent: "center",
      paddingHorizontal: space[2],
      paddingVertical: space[1],
    },
    filterInput: {
      borderWidth: border.width.thin,
      borderRadius: radius.sm,
      paddingHorizontal: space[2],
      paddingVertical: space[1],
      fontSize: font.size.sm,
    },
    editInput: {
      borderWidth: border.width.thin,
      borderRadius: radius.sm,
      paddingHorizontal: space[2],
      paddingVertical: space[1],
      fontSize: font.size.md,
    },
    groupHeader: {
      paddingHorizontal: space[3],
      paddingVertical: space[2],
    },
    detailsRow: {
      paddingHorizontal: space[4],
      paddingVertical: space[2],
    },
    header: { flexShrink: 1 },
    sortable: { flexDirection: "row", alignItems: "center", gap: space[1] },
    // The arrow before the text, so the text lines up with the numbers under it.
    sortableEnd: { flexDirection: "row-reverse" },
    end: { textAlign: "right", fontVariant: ["tabular-nums"] },
    empty: { flex: 1, textAlign: "center", padding: space[3] },
    footer: {
      borderTopWidth: border.width.thin,
      paddingHorizontal: space[3],
      paddingVertical: space[2],
      alignItems: "flex-end",
    },
  }),
);
