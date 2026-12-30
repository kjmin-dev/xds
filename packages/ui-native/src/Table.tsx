import {
  arrowDown,
  arrowUp,
  arrowUpDown,
  chevronDown,
  chevronRight,
  gripVertical,
  slidersHorizontal,
} from "@acme/tokens/icons";
import { memo, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  type HostInstance,
  I18nManager,
  Platform,
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from "react-native-gesture-handler";
import { useSheetPan } from "./BottomSheet.tsx";
import { Checkbox } from "./Checkbox.tsx";
import { edgeScroll, scrollStep } from "./edgeScroll.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { type Scroller, scrollerOf, triggerHaptic, useAnimated, useLatest } from "./motion.ts";
import { Pagination } from "./Pagination.tsx";
import {
  editsColumn,
  filterTableRows,
  groupTableRows,
  type IndexedColumn,
  moveTableColumn,
  pressColumn,
  selectionState,
  type TableCellEditSpec,
  type TableCellSpec,
  type TableColumnSpec,
  type TableFilterSpec,
  type TableRowGroup,
  type TableRowSpec,
  tablePage,
  toggleAllRows,
  toggleStringItem,
  upsertTableFilter,
  visibleTableColumns,
} from "./tableHelpers.ts";
import {
  headerSpans,
  layoutColumns,
  pinnedRange,
  sameRoom,
  stuckBy,
  type TableColumnsLayout,
  tableDropPlace,
  type TableRoom,
  tableScroll,
  widestWords,
} from "./tableLayout.ts";
import {
  createRowHeights,
  drawnRuns,
  FIRST_ROWS,
  type RowsWindow,
  rowsNear,
  WINDOWED_ROWS_FROM,
} from "./tableWindow.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useControl, useTheme } from "./theme.ts";

export type TableColumn = TableColumnSpec;

/** A row of a Table: its values, one for each column, in the columns' order. */
export type TableRow = TableRowSpec;

/** A per-column filter query. */
export type TableFilter = TableFilterSpec;

/** A cell of a `custom` column, for the app to draw: which one it is, and its text in the row. */
export type TableCell = TableCellSpec;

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
  /**
   * Keeps the header row and its filters in view as the rows scroll: over the table's own rows
   * when `style` bounds its height, and at the top of the scroll view the table is in, up to the
   * table's last row.
   */
  stickyHeader?: boolean;
  /**
   * Keeps the first column, with the expand and checkbox cells before it, at the leading edge
   * where the columns do not fit and the table scrolls sideways.
   */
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
  /**
   * Puts a filter input under the header of each column. A column's own `filterable` wins: `false`
   * leaves it out, and `true` gives it one without this.
   */
  filterable?: boolean;
  /** Controlled list of active per-column filters. */
  filters?: readonly TableFilter[];
  /** Called with updated column filters when `filterable` is on. */
  onFiltersChange?: (filters: TableFilter[]) => void;
  /** Accessible name prefix for column filter inputs: `filterColumn` of `Labels` unless set. */
  filterColumnLabel?: string;
  /** Enables a toolbar control to show or hide the columns that do not say `hideable: false`. */
  columnToggle?: boolean;
  /** Controlled list of hidden column keys. */
  hiddenColumns?: readonly string[];
  /** Called with updated hidden column keys when `columnToggle` is on. */
  onHiddenColumnsChange?: (keys: string[]) => void;
  /** Label for the column visibility toggle: `columns` of `Labels` unless set. */
  columnsLabel?: string;
  /** Puts a grip in each header that a finger drags to move the column among the others. */
  reorderableColumns?: boolean;
  /**
   * The columns by key, in the order they are shown. One that it does not name comes after those
   * it does. The cells of a row stay in the order of `columns`.
   */
  columnOrder?: readonly string[];
  /** Called with the keys of all columns in their new order, once for each move. */
  onColumnOrderChange?: (keys: string[]) => void;
  /** Accessible name prefix for the grips: `moveColumn` of `Labels` unless set. */
  moveColumnLabel?: string;
  /** Column key used to group visible rows under labeled group headers. */
  groupBy?: string;
  /**
   * Lets a person edit the cells of each column. A column's own `editable` wins: `false` leaves it
   * out, and `true` lets its cells be edited without this.
   */
  editable?: boolean;
  /**
   * Called with the text of an edited cell, once: on Return, as the field is left, or as another
   * cell is opened.
   */
  onCellEdit?: (edit: TableCellEdit) => void;
  /** Accessible name prefix for editable cells: `editCell` of `Labels` unless set. */
  editCellLabel?: string;
  /**
   * Draws the cells of each column that is `custom`. It may hold controls: a press on one does
   * not press the row.
   */
  renderCell?: (cell: TableCell) => ReactNode;
  /** Makes each row one to press, with a button named by its first text, and gets its id. */
  onRowPress?: (id: string) => void;
  /**
   * Put on the component's root view, after its own style. With a height of its own (`height`,
   * `maxHeight` or `flex`) the table scrolls its rows in it.
   */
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
  draft: string;
};

/**
 * Rows of data under a row of column headers, to read and compare across. The columns share
 * the width by their longest text, and a cell's text wraps between words. Where the longest words
 * do not fit side by side, the table scrolls sideways. The header of a sortable column is a
 * button that asks for the rows sorted by it, ascending first and then the other way; the header
 * they are sorted by shows an arrow, and a screen reader hears the order after its name. The rows
 * are shown in the order given. With `reorderableColumns` a person puts the columns in order by the
 * grips in their headers.
 *
 * A table of very many rows (`WINDOWED_ROWS_FROM`) draws only those near the view of the scroll
 * view it is in, or of its own, and keeps the room of the others.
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
  reorderableColumns = false,
  columnOrder,
  onColumnOrderChange,
  moveColumnLabel,
  groupBy,
  editable = false,
  onCellEdit,
  editCellLabel,
  renderCell,
  onRowPress,
  style,
}: TableProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const { space } = useTheme();
  const control = useControl();
  const [internalPage, setInternalPage] = useState(1);
  const [internalExpandedRows, setInternalExpandedRows] = useState<string[]>([]);
  const [internalFilters, setInternalFilters] = useState<TableFilter[]>([]);
  const [internalHiddenColumns, setInternalHiddenColumns] = useState<string[]>([]);
  const [internalColumnOrder, setInternalColumnOrder] = useState<readonly string[]>([]);
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);

  const activeExpandedRows = expandedRows ?? internalExpandedRows;
  const activeFilters = filters ?? internalFilters;
  const activeHiddenColumns = hiddenColumns ?? internalHiddenColumns;
  const activeColumnOrder = columnOrder ?? internalColumnOrder;

  const visibleColumns = useMemo(
    () => visibleTableColumns(columns, activeHiddenColumns, activeColumnOrder),
    [columns, activeHiddenColumns, activeColumnOrder],
  );
  const pressedBy = onRowPress ? pressColumn(visibleColumns, editable) : undefined;
  const filteredRows = useMemo(
    () => (totalRows === undefined ? filterTableRows(columns, rows, activeFilters) : rows),
    [columns, rows, activeFilters, totalRows],
  );

  const {
    pageCount,
    page: activePage,
    rows: visibleRows,
  } = useMemo(
    () => tablePage(filteredRows, { page: page ?? internalPage, pageSize, totalRows }),
    [filteredRows, page, internalPage, pageSize, totalRows],
  );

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

  const { all: allChecked, some: someChecked } = selectionState(visibleRows, selectedSet);

  const resolvedSelectAll = selectAllLabel ?? labels.selectAll;
  const resolvedSelectRow = selectRowLabel ?? labels.selectRow;
  const resolvedExpandRow = expandRowLabel ?? labels.expandRow;
  const resolvedCollapseRow = collapseRowLabel ?? labels.collapseRow;
  const resolvedFilterColumn = filterColumnLabel ?? labels.filterColumn;
  const resolvedColumns = columnsLabel ?? labels.columns;
  const resolvedMoveColumn = moveColumnLabel ?? labels.moveColumn;
  const resolvedEditCell = editCellLabel ?? labels.editCell;

  const selectionRef = useLatest({ selectedRows, onSelectedRowsChange });
  const expansionRef = useLatest({
    expandedRows,
    activeExpandedRows,
    onExpandedRowsChange,
  });
  const onCellEditRef = useLatest(onCellEdit);
  const onRowPressRef = useLatest(onRowPress);
  // The open edit as the last event left it. Return is followed by the blur of the field, and the
  // blur of one cell can come after the next is open, before the table has drawn either.
  const openEditRef = useRef<EditingCell | null>(null);

  const toggleAll = () => {
    onSelectedRowsChange?.(toggleAllRows(visibleRows, selectedRows));
  };

  const toggleRow = (id: string) => {
    const { selectedRows: cur, onSelectedRowsChange: emit } = selectionRef.current;
    emit?.(toggleStringItem(cur, id));
  };

  const pressRow = (id: string) => onRowPressRef.current?.(id);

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

  const handleMoveColumn = (from: number, to: number) => {
    const next = moveTableColumn(columns, activeHiddenColumns, activeColumnOrder, from, to);
    if (columnOrder === undefined) setInternalColumnOrder(next);
    onColumnOrderChange?.(next);
  };

  const changeEdit = (next: EditingCell | null) => {
    openEditRef.current = next;
    setEditingCell(next);
  };

  const finishEdit = () => {
    const open = openEditRef.current;
    if (!open) return;
    changeEdit(null);
    onCellEditRef.current?.({ rowId: open.rowId, column: open.column, value: open.draft });
  };

  /** Whether the edit that is open is of this cell, and not of one opened since. */
  const isOpen = (rowId: string, column: string) =>
    openEditRef.current?.rowId === rowId && openEditRef.current.column === column;

  const handleStartEdit = (rowId: string, column: string, value: string) => {
    finishEdit();
    changeEdit({ rowId, column, draft: value });
  };

  const handleDraftChange = (rowId: string, column: string, draft: string) => {
    if (isOpen(rowId, column)) changeEdit({ rowId, column, draft });
  };

  const handleCommitEdit = (rowId: string, column: string) => {
    if (isOpen(rowId, column)) finishEdit();
  };

  const handleCancelEdit = (rowId: string, column: string) => {
    if (isOpen(rowId, column)) changeEdit(null);
  };

  const handlePageChange = (nextPage: number) => {
    if (page === undefined) setInternalPage(nextPage);
    onPageChange?.(nextPage);
  };

  const weights = useMemo(
    () =>
      visibleColumns.map(({ column, index }) => {
        // A grip is about as wide as three characters more.
        let max = column.label.length + (column.sortable ? 2 : 0) + (reorderableColumns ? 3 : 0);
        for (let r = 0; r < visibleRows.length; r++) {
          const cell = visibleRows[r]?.cells[index];
          if (cell) {
            const len = longestWordLength(cell);
            if (len > max) max = len;
          }
        }
        return max + 4;
      }),
    [visibleColumns, visibleRows, reorderableColumns],
  );

  const words = useMemo(
    () => widestWords(visibleColumns, visibleRows),
    [visibleColumns, visibleRows],
  );
  const [room, setRoom] = useState<TableRoom>();
  const leading = (expandable ? space[8] : 0) + (selectable ? control.checkbox + 2 * space[2] : 0);
  const layout = useMemo(
    () => layoutColumns(weights, room, leading, stickyFirstColumn),
    [weights, room, leading, stickyFirstColumn],
  );
  const scrollX = useAnimated(0);
  const pin = useMemo((): Pin | undefined => {
    const range = pinnedRange(layout, room, Platform.OS === "android");
    return range && layout.pinned !== undefined
      ? { width: layout.pinned, translateX: scrollX.interpolate(range) }
      : undefined;
  }, [layout, room, scrollX]);
  const { scrolls, header: headerPlace } = tableScroll(
    StyleSheet.flatten(style) ?? undefined,
    stickyHeader,
  );
  const { frameRef, bodyRef, place, translateY } = usePageStick(stickyHeader);
  const { held, onGrip, onHeader, onLift, onDrag, onDrop, onAdjust } = useColumnDrag({
    enabled: reorderableColumns,
    keys: visibleColumns.map(({ column }) => column.key),
    leading,
    layout,
    rtl: room?.rtl ?? I18nManager.isRTL,
    bodyRef,
    onMove: handleMoveColumn,
  });
  const lines = useMemo(() => tableLines(visibleRows, groupedRows), [visibleRows, groupedRows]);
  const windowed = visibleRows.length >= WINDOWED_ROWS_FROM;
  const { rowsRef, runs, followRows } = useRowsNear({
    ids: lines.ids,
    windowed,
    scrolls,
    layout,
    kept: editingCell ? `row:${editingCell.rowId}` : undefined,
    frameRef,
  });

  const hideableColumns = useMemo(
    () => columns.filter((column) => column.hideable !== false),
    [columns],
  );

  const renderRow = (row: TableRow) => {
    const isEditingRow = editingCell?.rowId === row.id;
    return (
      <Row
        key={`row:${row.id}`}
        row={row}
        columns={visibleColumns}
        cells={layout.cells}
        pin={pin}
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
        onCancelEdit={handleCancelEdit}
        renderCell={renderCell}
        pressedBy={pressedBy}
        onPressRow={pressRow}
      />
    );
  };

  const renderLine = (line: TableLine) =>
    "row" in line ? (
      renderRow(line.row)
    ) : (
      <View
        key={`group:${line.group}`}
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
          {`${line.group} (${line.count})`}
        </Text>
      </View>
    );

  const headerCells = visibleColumns.map(({ column }, visibleIndex) => {
    const flex = layout.cells[visibleIndex];
    const direction = sort?.column === column.key ? sort.direction : undefined;
    const isHeld = held?.from === visibleIndex;
    const color = direction || isHeld ? colors.tableHeaderTextHover : colors.tableHeaderText;
    const end = column.align === "end";
    const title = (
      <Text variant="label" style={[styles.header, end && styles.end, { color }]} numberOfLines={1}>
        {column.label}
      </Text>
    );
    const withGrip = (header: ReactNode) => (
      <View
        key={column.key}
        role="columnheader"
        onLayout={({ nativeEvent }) => onHeader(column.key, nativeEvent.layout.width)}
        style={[
          styles.movable,
          end && styles.movableEnd,
          flex,
          isHeld && { backgroundColor: colors.tableBackground },
        ]}
      >
        <ColumnGrip
          column={column.key}
          label={`${resolvedMoveColumn}: ${column.label}`}
          color={color}
          at={visibleIndex}
          count={visibleColumns.length}
          onGrip={onGrip}
          onLift={onLift}
          onDrag={onDrag}
          onDrop={onDrop}
          onAdjust={onAdjust}
        />
        {header}
        {held && held.to === visibleIndex && held.to !== held.from ? (
          <View
            style={[
              styles.dropLine,
              held.to < held.from ? styles.dropBefore : styles.dropAfter,
              { backgroundColor: colors.borderFocus },
            ]}
          />
        ) : null}
      </View>
    );
    if (!column.sortable) {
      return reorderableColumns ? (
        withGrip(<View style={[styles.afterGrip, end && styles.afterGripEnd]}>{title}</View>)
      ) : (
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
    const sorts = (
      <Pressable
        key={column.key}
        role="button"
        aria-label={order ? `${column.label}, ${order}` : column.label}
        onPress={() => onSortChange?.(nextSort(sort, column.key))}
        style={({ pressed }) => [
          ...(reorderableColumns
            ? [styles.afterGrip, end && styles.afterGripEnd]
            : [styles.cell, flex]),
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
    return reorderableColumns ? withGrip(sorts) : sorts;
  });

  const hasFilters = visibleColumns.some(({ column }) => column.filterable ?? filterable);
  const filterCells = visibleColumns.map(({ column }, visibleIndex) => (
    <View key={column.key} style={[styles.filterCell, layout.cells[visibleIndex]]}>
      {(column.filterable ?? filterable) ? (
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
  ));

  const headerRow = (
    <View role="row" style={[styles.row, { backgroundColor: colors.tableHeaderBackground }]}>
      <Leading pin={pin} background={colors.tableHeaderBackground}>
        {expandable ? <View role="columnheader" style={styles.expandCell} /> : null}
        {selectable ? (
          <View role="columnheader" style={styles.selectCell}>
            <Checkbox
              accessibilityLabel={resolvedSelectAll}
              checked={allChecked}
              indeterminate={someChecked}
              onChange={toggleAll}
            />
          </View>
        ) : null}
        {headerCells[0]}
      </Leading>
      {headerCells.slice(1)}
    </View>
  );

  // Over the rows, which go under it where it stays.
  const header = (
    <Animated.View
      onLayout={(event) => place(event.nativeEvent.layout.height)}
      style={[styles.over, translateY && { transform: [{ translateY }] }]}
    >
      {reorderableColumns ? (
        // Its own root, so that an app needs none around the table. Inside another it does nothing.
        <GestureHandlerRootView style={styles.whole}>{headerRow}</GestureHandlerRootView>
      ) : (
        headerRow
      )}

      {hasFilters ? (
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
          <Leading pin={pin} background={colors.tableHeaderBackground}>
            {expandable ? <View style={styles.expandCell} /> : null}
            {selectable ? <View style={styles.selectCell} /> : null}
            {filterCells[0]}
          </Leading>
          {filterCells.slice(1)}
        </View>
      ) : null}
    </Animated.View>
  );

  const tableRows =
    visibleRows.length === 0 && empty !== undefined ? (
      <View role="row" style={[styles.row, styles.divided, { borderColor: colors.tableBorder }]}>
        <Text tone="secondary" style={styles.empty}>
          {empty}
        </Text>
      </View>
    ) : windowed ? (
      <View ref={rowsRef} collapsable={false} onLayout={followRows}>
        {runs.map(({ start, end, room: left }, index) => [
          // Always there, so that each child is either the room before a run or one of its rows.
          <View key={`room:${index}`} collapsable={false} style={{ height: left }} />,
          lines.all.slice(start, end).map(renderLine),
        ])}
      </View>
    ) : (
      lines.all.map(renderLine)
    );

  const body = (
    <View
      ref={bodyRef}
      onLayout={() => place()}
      style={
        layout.across === undefined
          ? scrolls && styles.shrinks
          : [styles.whole, { width: layout.across }]
      }
    >
      {headerPlace === "above" ? header : null}
      {scrolls ? (
        <ScrollView
          // A table with a height of its own inside a page takes the drags on it, on Android too.
          nestedScrollEnabled
          alwaysBounceVertical={false}
          keyboardShouldPersistTaps="handled"
          style={styles.shrinks}
        >
          {headerPlace === "inside" ? header : null}
          {tableRows}
        </ScrollView>
      ) : (
        tableRows
      )}
    </View>
  );

  return (
    <View
      ref={frameRef}
      role="table"
      aria-label={label}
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

      <Ruler columns={visibleColumns} words={words} grips={reorderableColumns} onRoom={setRoom} />

      {layout.across === undefined ? (
        body
      ) : (
        <Animated.ScrollView
          horizontal
          directionalLockEnabled
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={1}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
            useNativeDriver: true,
          })}
          style={scrolls ? styles.shrinks : styles.whole}
        >
          {body}
        </Animated.ScrollView>
      )}

      {pageSize && pageSize > 0 && pageCount > 1 ? (
        <View style={[styles.footer, { borderTopColor: colors.tableBorder }]}>
          <Pagination count={pageCount} value={activePage} onChange={handlePageChange} />
        </View>
      ) : null}
    </View>
  );
}

/** How the cells that stay at the leading edge follow the sideways scroll, natively. */
type Pin = { width: number; translateX: Animated.AnimatedInterpolation<number> };

/** The expand and checkbox cells of a row and its first column, which stay in place together. */
function Leading({
  pin,
  background,
  children,
}: {
  pin: Pin | undefined;
  /** What hides the cells that go under these. */
  background: string;
  children: ReactNode;
}) {
  const styles = useStyles();
  if (!pin) return children;
  return (
    <Animated.View
      style={[
        styles.row,
        styles.pinned,
        {
          width: pin.width,
          backgroundColor: background,
          transform: [{ translateX: pin.translateX }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Measures, out of sight, the table's room and the least each column needs: its header and its
 * widest words on one line, with a cell's padding. React Native answers in the layout effect, so
 * the columns are placed before the first frame is drawn, and a new text size measures again.
 */
function Ruler({
  columns,
  words,
  grips,
  onRoom,
}: {
  columns: readonly IndexedColumn<TableColumn>[];
  words: readonly (readonly string[])[];
  /** Whether each header starts with one. */
  grips: boolean;
  onRoom: (change: (room: TableRoom | undefined) => TableRoom) => void;
}) {
  const styles = useStyles();
  const ref = useRef<HostInstance>(null);
  const measure = () => {
    const start = ref.current?.firstElementChild;
    const texts = ref.current?.lastElementChild;
    if (!ref.current || !start || !texts) return;
    const table = ref.current.getBoundingClientRect();
    const next: TableRoom = {
      width: table.width,
      columns: Array.from(texts.children, (column) =>
        Math.ceil(column.getBoundingClientRect().width),
      ),
      rtl: start.getBoundingClientRect().x > table.x + table.width / 2,
    };
    onRoom((room) => (room && sameRoom(room, next) ? room : next));
  };
  useLayoutEffect(measure);
  return (
    <View
      ref={ref}
      onLayout={measure}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.ruler}
    >
      <View collapsable={false} style={styles.start} />
      <View collapsable={false} style={styles.texts}>
        {columns.map(({ column }, index) => (
          <View
            key={column.key}
            onLayout={measure}
            style={[styles.text, column.minWidth !== undefined && { minWidth: column.minWidth }]}
          >
            <View style={[column.sortable && styles.sortable, grips && styles.besideGrip]}>
              <Text variant="label" numberOfLines={1}>
                {column.label}
              </Text>
              {column.sortable ? <Icon icon={arrowUpDown} size="xs" /> : null}
            </View>
            {words[index]?.map((word) => (
              <Text key={word} numberOfLines={1}>
                {word}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

/** A column in the hand. Lengths are counted from the leading edge of what the table shows. */
type ColumnDrag = {
  keys: readonly string[];
  from: number;
  to: number;
  /** Where the finger is, once it has moved. */
  at: number | undefined;
  /** Where on the screen the table's leading edge is, and how much of its width it shows. */
  edge: number;
  width: number;
  scroller: Scroller | undefined;
  /** How far the table is scrolled from its leading edge, and how far it can be. */
  scrolled: number;
  furthest: number;
};

/** What the grips of a table's columns do, and the column that one of them holds. */
function useColumnDrag({
  enabled,
  keys,
  leading,
  layout,
  rtl,
  bodyRef,
  onMove,
}: {
  enabled: boolean;
  /** The columns shown, in their order. */
  keys: readonly string[];
  /** The width of the cells before the first column. */
  leading: number;
  layout: TableColumnsLayout;
  rtl: boolean;
  bodyRef: { readonly current: HostInstance | null };
  onMove: (from: number, to: number) => void;
}) {
  const widths = useRef(new Map<string, number>());
  const grips = useRef(new Map<string, HostInstance>());
  const drag = useRef<ColumnDrag | undefined>(undefined);
  // A column that a screen reader moved, whose grip keeps its focus.
  const adjusted = useRef<string | undefined>(undefined);
  const [held, setHeld] = useState<{ from: number; to: number }>();
  const scrolls = layout.across !== undefined;
  const pinned = layout.pinned !== undefined;

  const follow = (now: ColumnDrag) => {
    if (now.at === undefined) return;
    const spans = headerSpans(
      now.keys.map((key) => widths.current.get(key) ?? 0),
      { leading, scrolled: now.scrolled, pinned },
    );
    const to = tableDropPlace(spans, now.from, now.at);
    if (to === now.to) return;
    now.to = to;
    triggerHaptic("selection");
    setHeld({ from: now.from, to });
  };

  const onLift = (key: string) => {
    const from = keys.indexOf(key);
    const body = bodyRef.current?.getBoundingClientRect();
    if (from === -1 || !body) return;
    const scroller = scrolls ? scrollerOf(bodyRef.current) : undefined;
    const view = scroller?.getBoundingClientRect() ?? body;
    drag.current = {
      keys,
      from,
      to: from,
      at: undefined,
      edge: rtl ? view.x + view.width : view.x,
      width: view.width,
      scroller,
      scrolled: rtl ? body.x + body.width - view.x - view.width : view.x - body.x,
      furthest: Math.max(0, body.width - view.width),
    };
    setHeld({ from, to: from });
    triggerHaptic("impactLight");
  };

  const onDrag = (x: number) => {
    const now = drag.current;
    if (!now) return;
    now.at = rtl ? now.edge - x : x - now.edge;
    follow(now);
  };

  const onDrop = (canceled: boolean) => {
    const now = drag.current;
    if (!now) return;
    drag.current = undefined;
    setHeld(undefined);
    if (!canceled && now.to !== now.from) onMove(now.from, now.to);
  };

  const onAdjust = (key: string, by: -1 | 1) => {
    const from = keys.indexOf(key);
    const to = from + by;
    if (from === -1 || to < 0 || to >= keys.length) return;
    adjusted.current = key;
    onMove(from, to);
  };

  const onHeader = (key: string, width: number) => {
    widths.current.set(key, width);
  };

  const onGrip = (key: string, view: HostInstance) => {
    grips.current.set(key, view);
    return () => {
      if (grips.current.get(key) === view) grips.current.delete(key);
    };
  };

  const order = enabled ? keys.join("\n") : undefined;
  useLayoutEffect(() => {
    // The app changed the columns under the finger, and the places it knows are of other columns.
    if (!drag.current || drag.current.keys.join("\n") === order) return;
    drag.current = undefined;
    setHeld(undefined);
  }, [order]);

  useEffect(() => {
    const grip = adjusted.current === undefined ? undefined : grips.current.get(adjusted.current);
    adjusted.current = undefined;
    if (grip) AccessibilityInfo.sendAccessibilityEvent(grip, "focus");
  }, [order]);

  const followRef = useLatest(follow);
  const dragging = held !== undefined;
  // Android counts the scroll from the left, and iOS from the leading edge.
  const fromEnd = rtl && Platform.OS === "android";
  useEffect(() => {
    if (!dragging) return;
    let frame = 0;
    const tick = () => {
      const now = drag.current;
      if (now?.scroller && now.at !== undefined) {
        const to = scrollStep(now.scrolled, edgeScroll(now.at, 0, now.width), now.furthest);
        if (to !== now.scrolled) {
          now.scrolled = to;
          now.scroller.scrollTo({ x: fromEnd ? now.furthest - to : to, animated: false });
          followRef.current(now);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [dragging, fromEnd, followRef]);

  return { held, onGrip, onHeader, onLift, onDrag, onDrop, onAdjust };
}

const ADJUSTS = [{ name: "increment" }, { name: "decrement" }];

/** What a finger drags a column by. A screen reader has it as a slider over the columns' places. */
function ColumnGrip({
  column,
  label,
  color,
  at,
  count,
  onGrip,
  onLift,
  onDrag,
  onDrop,
  onAdjust,
}: {
  column: string;
  label: string;
  color: string;
  /** The place of the column among the `count` that are shown. */
  at: number;
  count: number;
  onGrip: (column: string, view: HostInstance) => () => void;
  onLift: (column: string) => void;
  onDrag: (x: number) => void;
  onDrop: (canceled: boolean) => void;
  onAdjust: (column: string, by: -1 | 1) => void;
}) {
  const styles = useStyles();
  const pan = usePanGesture({
    // In a sheet, a drag on the grip moves the column and not the sheet.
    block: useSheetPan(),
    // From the touch on, so that nothing the table is in takes the drag for a scroll.
    minDistance: 0,
    disableReanimated: true,
    onActivate: () => onLift(column),
    onUpdate: (event) => onDrag(event.absoluteX),
    onFinalize: (event) => onDrop(event.canceled),
  });
  return (
    <GestureDetector gesture={pan}>
      <View
        ref={(view) => (view ? onGrip(column, view) : undefined)}
        collapsable={false}
        accessible
        // Not `role="slider"`, for the reasons Slider has.
        accessibilityRole="adjustable"
        aria-label={label}
        accessibilityValue={{
          min: 1,
          max: count,
          now: at + 1,
          // iOS reads a value without text as a percentage. Android reads the numbers as they are.
          ...(Platform.OS === "ios" ? { text: `${at + 1} / ${count}` } : {}),
        }}
        accessibilityActions={ADJUSTS}
        onAccessibilityAction={({ nativeEvent }) =>
          onAdjust(column, nativeEvent.actionName === "increment" ? 1 : -1)
        }
        style={styles.grip}
      >
        <Icon icon={gripVertical} size="xs" color={color} />
      </View>
    </GestureDetector>
  );
}

const NATIVE = {
  minus: (a: Animated.Node, b: Animated.Node): Animated.Node =>
    Animated.subtract(a as Animated.Value, b as Animated.Value),
  positive: (a: Animated.Node): Animated.Node =>
    (a as Animated.Value).interpolate({
      inputRange: [0, 1],
      outputRange: [0, 1],
      extrapolateLeft: "clamp",
    }),
};

/**
 * Keeps the header at the top of the scroll view the table is in. The header follows that
 * scroll natively, on the event the scroll view sends anyway, so it stays with the finger.
 */
function usePageStick(enabled: boolean) {
  const frameRef = useRef<HostInstance>(null);
  const bodyRef = useRef<HostInstance>(null);
  const measured = useRef({ header: 0, from: 0, room: 0 });
  const scrollY = useAnimated(0);
  const from = useAnimated(0);
  const room = useAnimated(0);

  const place = (header?: number) => {
    const now = measured.current;
    if (header !== undefined) now.header = header;
    const page = enabled ? scrollerOf(frameRef.current) : undefined;
    const body = bodyRef.current?.getBoundingClientRect();
    if (!page || !body) return;
    const start = body.y - page.getBoundingClientRect().y + page.scrollTop;
    const left = Math.max(0, body.height - now.header);
    if (Math.abs(start - now.from) >= 0.5) {
      now.from = start;
      from.setValue(start);
    }
    if (Math.abs(left - now.room) >= 0.5) {
      now.room = left;
      room.setValue(left);
    }
  };

  const placeRef = useLatest(place);
  useEffect(() => {
    const page = enabled ? scrollerOf(frameRef.current) : undefined;
    if (!page) return;
    scrollY.setValue(page.scrollTop);
    const attached = Animated.attachNativeEvent(
      page,
      "onScroll",
      [{ nativeEvent: { contentOffset: { y: scrollY } } }],
      undefined,
    );
    // What is above the table may have changed its height, of which nothing tells the table.
    const listener = scrollY.addListener(() => placeRef.current());
    placeRef.current();
    return () => {
      scrollY.removeListener(listener);
      attached.detach();
    };
  }, [enabled, placeRef, scrollY]);

  const translateY = useMemo(
    () => (enabled ? stuckBy(scrollY, from, room, NATIVE) : undefined),
    [enabled, scrollY, from, room],
  );
  return { frameRef, bodyRef, place, translateY };
}

/** What a table has under its header: its rows, and the names of their groups between them. */
type TableLine = { row: TableRow } | { group: string; count: number };

function tableLines(
  rows: readonly TableRow[],
  groups: readonly TableRowGroup<TableRow>[] | null,
): { all: TableLine[]; ids: string[] } {
  const all: TableLine[] = groups
    ? groups.flatMap((group): TableLine[] => [
        { group: group.key, count: group.rows.length },
        ...group.rows.map((row) => ({ row })),
      ])
    : rows.map((row) => ({ row }));
  // As the lines' keys are.
  const ids = all.map((line) => ("row" in line ? `row:${line.row.id}` : `group:${line.group}`));
  return { all, ids };
}

const NO_ROWS: readonly string[] = [];

/** The rows drawn, and where each of `ids` starts (`RowHeights.offsets`). */
type Shown = RowsWindow & { ids: readonly string[] | undefined; offsets: Float64Array | undefined };

/**
 * Follows the scroll view that the rows go through, the table's own or the page's, and says which
 * of them to draw: all of them where there is none.
 */
function useRowsNear({
  ids,
  windowed,
  scrolls,
  layout,
  kept,
  frameRef,
}: {
  ids: readonly string[];
  windowed: boolean;
  /** Whether the table scrolls its own rows. */
  scrolls: boolean;
  layout: TableColumnsLayout;
  /** The row that stays drawn. */
  kept: string | undefined;
  frameRef: { readonly current: HostInstance | null };
}) {
  const rowsRef = useRef<HostInstance>(null);
  const [heights] = useState(createRowHeights);
  // With where each row starts, by the heights known as it was set: `heights` changes in place, of
  // which nothing would tell a render.
  const [shown, setShown] = useState<Shown>({ ...FIRST_ROWS, ids: undefined, offsets: undefined });
  const offsets = useMemo(
    () =>
      shown.offsets && shown.ids === ids
        ? shown.offsets
        : heights.offsets(windowed ? ids : NO_ROWS),
    [heights, windowed, ids, shown],
  );
  const runs = useMemo(
    () => drawnRuns(offsets, shown, kept === undefined ? undefined : ids.indexOf(kept)),
    [offsets, shown, kept, ids],
  );

  /** Takes the heights of the rows that are drawn. */
  const measure = (): boolean => {
    // Each run of rows is after the view that keeps the room before it.
    const drawn = runs.flatMap(({ start, end }) => [undefined, ...ids.slice(start, end)]);
    const measured = Array.from(rowsRef.current?.children ?? [], (view, index) => {
      const id = drawn[index];
      return [id ?? "", id === undefined ? 0 : view.getBoundingClientRect().height] as const;
    });
    return heights.measure(measured);
  };

  const follow = (scrolled?: number, moved = false) => {
    const rows = rowsRef.current;
    const scroller = scrollerOf(scrolls ? rows : frameRef.current);
    const near = (): RowsWindow => {
      if (!rows || !scroller) return { start: 0, end: ids.length };
      const view = scroller.getBoundingClientRect();
      // From the start of what scrolls, since an event tells of a scroll before the views do.
      const from = rows.getBoundingClientRect().y - view.y + scroller.scrollTop;
      return rowsNear(heights.offsets(ids), (scrolled ?? scroller.scrollTop) - from, view.height);
    };
    const next = near();
    if (!moved && next.start === shown.start && next.end === shown.end) return;
    // Before some of them go, as their room has to be as tall as they were.
    measure();
    setShown({ ...next, ids, offsets: heights.offsets(ids) });
  };

  // The rows are as tall as the columns make them.
  const laidOutRef = useRef<TableColumnsLayout>(undefined);
  useLayoutEffect(() => {
    if (!windowed) return;
    const resized = laidOutRef.current !== layout;
    laidOutRef.current = layout;
    if (resized) {
      heights.clear();
      measure();
    }
    follow(undefined, resized || shown.ids !== ids);
  });

  const followRef = useLatest(follow);
  const scrollY = useAnimated(0);
  const across = layout.across !== undefined;
  useEffect(() => {
    if (!windowed) return;
    const scroller = scrollerOf(scrolls ? rowsRef.current : frameRef.current);
    if (!scroller) return;
    // The animations' event, since a scroll view sends the other as often as its app asks.
    const attached = Animated.attachNativeEvent(
      scroller,
      "onScroll",
      [{ nativeEvent: { contentOffset: { y: scrollY } } }],
      undefined,
    );
    // Once a frame: where rows take longer to draw than to scroll past, the events queue up, and
    // only the last of them says which rows are wanted.
    let frame: number | undefined;
    let scrolled = 0;
    const listener = scrollY.addListener(({ value }) => {
      scrolled = value;
      if (frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        followRef.current(scrolled);
      });
    });
    followRef.current();
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      scrollY.removeListener(listener);
      attached.detach();
    };
    // Other views are drawn once the table scrolls sideways, `across`.
  }, [windowed, scrolls, across, frameRef, followRef, scrollY]);

  // A screen that was hidden, where nothing has a size, tells its views once it is shown.
  const followRows = () => followRef.current();
  return { rowsRef, runs, followRows };
}

type RowProps = {
  row: TableRow;
  columns: readonly IndexedColumn<TableColumn>[];
  cells: TableColumnsLayout["cells"];
  pin: Pin | undefined;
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
  onDraftChange: (rowId: string, column: string, draft: string) => void;
  onCommitEdit: (rowId: string, column: string) => void;
  onCancelEdit: (rowId: string, column: string) => void;
  renderCell: TableProps["renderCell"];
  /** The column whose cell is the row's button, in a table whose rows can be pressed. */
  pressedBy: string | undefined;
  onPressRow: (id: string) => void;
};

/** The cells of a row beside each other, on the fill that says it is selected or pressed. */
function PressedRow({
  onPress,
  selected,
  pin,
  leading,
  children,
}: {
  onPress: (() => void) | undefined;
  selected: boolean;
  pin: Pin | undefined;
  /** The cells that stay in place where the others scroll sideways. */
  leading: ReactNode;
  children: ReactNode;
}) {
  const styles = useStyles();
  const colors = useColors();
  const style = (filled: boolean) => [
    styles.row,
    styles.divided,
    { borderColor: colors.tableBorder },
    filled && { backgroundColor: colors.tableHeaderBackground },
  ];
  const cells = (filled: boolean) => (
    <>
      <Leading
        pin={pin}
        background={filled ? colors.tableHeaderBackground : colors.tableBackground}
      >
        {leading}
      </Leading>
      {children}
    </>
  );
  if (!onPress) {
    return (
      <View role="row" style={style(selected)}>
        {cells(selected)}
      </View>
    );
  }
  return (
    // Its cells stay apart for a screen reader, as those of any row: one of them is its button.
    <Pressable
      role="row"
      accessible={false}
      onPress={onPress}
      style={({ pressed }) => style(selected || pressed)}
    >
      {({ pressed }) => cells(selected || pressed)}
    </Pressable>
  );
}

/** A row: drawn again only when its own cells, state, or the columns change. */
const Row = memo(
  ({
    row,
    columns,
    cells,
    pin,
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
    onCancelEdit,
    renderCell,
    pressedBy,
    onPressRow,
  }: RowProps) => {
    const styles = useStyles();
    const colors = useColors();
    const hasDetails = row.details !== undefined && row.details.length > 0;
    const rowTitle = row.cells[0] ?? row.id;

    // What a screen reader presses the row by. A finger presses the row itself, which is around
    // this and shows it.
    const asRowButton = (column: string, content: ReactNode) =>
      column === pressedBy ? (
        <View accessible role="button" onAccessibilityTap={() => onPressRow(row.id)}>
          {content}
        </View>
      ) : (
        content
      );

    const rowCells = columns.map(({ column, index }, visibleIndex) => {
      const cellValue = row.cells[index] ?? "";
      const isEditable = editsColumn(column, editable);
      const isEditing = isEditable && editingColumn === column.key;
      const end = column.align === "end";
      const cancelOnEscape = ({ nativeEvent }: { nativeEvent: { key: string } }) => {
        if (nativeEvent.key === "Escape") onCancelEdit(row.id, column.key);
      };
      return (
        <View key={column.key} role="cell" style={[styles.cell, cells[visibleIndex]]}>
          {isEditing ? (
            <TextInput
              aria-label={`${editCellLabel} ${column.label}`}
              value={editingDraft}
              onChangeText={(text) => onDraftChange(row.id, column.key, text)}
              onSubmitEditing={() => onCommitEdit(row.id, column.key)}
              onBlur={() => onCommitEdit(row.id, column.key)}
              // On iOS React Native names Escape among the keys typed, where UIKit passes it on. On
              // Android it is a key of the view, told of only with React Native's key events on.
              onKeyPress={cancelOnEscape}
              onKeyDown={cancelOnEscape}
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
            asRowButton(
              column.key,
              column.custom && renderCell ? (
                <View style={end ? styles.customEnd : styles.custom}>
                  {renderCell({ rowId: row.id, column: column.key, value: cellValue })}
                </View>
              ) : (
                <Text tone="inherit" style={[end && styles.end, { color: colors.tableText }]}>
                  {cellValue}
                </Text>
              ),
            )
          )}
        </View>
      );
    });

    return (
      <View>
        <PressedRow
          onPress={pressedBy === undefined ? undefined : () => onPressRow(row.id)}
          selected={selected}
          pin={pin}
          leading={
            <>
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
                    accessibilityLabel={`${selectRowLabel} ${rowTitle}`}
                    checked={selected}
                    onChange={() => onToggle(row.id)}
                  />
                </View>
              ) : null}
              {rowCells[0]}
            </>
          }
        >
          {rowCells.slice(1)}
        </PressedRow>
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

const useStyles = themed(({ border, font, radius, size, space }) =>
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
    // Drawn over what goes under them as the table scrolls: the first cells of a row over its
    // others, and the header over those too.
    pinned: { zIndex: 1 },
    over: { zIndex: 2 },
    shrinks: { flexGrow: 0, flexShrink: 1 },
    whole: { flexGrow: 0, flexShrink: 0 },
    ruler: { position: "absolute", top: 0, left: 0, right: 0, height: 0, opacity: 0 },
    start: { position: "absolute", top: 0, start: 0, width: 0, height: 0 },
    // As wide as any row of columns, so that no text is measured cut short.
    texts: { position: "absolute", top: 0, start: 0, width: 100_000, flexDirection: "row" },
    text: { alignItems: "flex-start", paddingHorizontal: space[3] },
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
      width: size.touch.checkbox + 2 * space[2],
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
    // A header with a grip, which takes the place of its padding at the start and is as high as
    // the row.
    movable: {
      flex: 1,
      flexBasis: 0,
      flexDirection: "row",
      alignItems: "stretch",
    },
    movableEnd: { justifyContent: "flex-end" },
    grip: {
      width: space[8],
      alignItems: "center",
      justifyContent: "center",
    },
    afterGrip: {
      flexGrow: 1,
      flexShrink: 1,
      justifyContent: "center",
      paddingEnd: space[3],
      paddingVertical: space[2],
    },
    afterGripEnd: { flexGrow: 0 },
    // For the measuring of a header, whose text the grip moves on by what it is wider than the
    // padding it replaces.
    besideGrip: { marginStart: space[8] - space[3] },
    // Where the column goes once it is let go.
    dropLine: {
      position: "absolute",
      top: 0,
      bottom: 0,
      width: border.width.thick,
      pointerEvents: "none",
    },
    dropBefore: { start: 0 },
    dropAfter: { end: 0 },
    // Over the start of its column, as the header of a column that does not sort is.
    sortable: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: space[1],
    },
    // The arrow before the text, so the text lines up with the numbers under it.
    sortableEnd: { flexDirection: "row-reverse" },
    end: { textAlign: "right", fontVariant: ["tabular-nums"] },
    // As wide as what the app draws, and where the column's texts are.
    custom: {
      alignItems: "flex-start",
    },
    customEnd: {
      alignItems: "flex-end",
    },
    empty: { flex: 1, textAlign: "center", padding: space[3] },
    footer: {
      borderTopWidth: border.width.thin,
      paddingHorizontal: space[3],
      paddingVertical: space[2],
      alignItems: "flex-end",
    },
  }),
);
