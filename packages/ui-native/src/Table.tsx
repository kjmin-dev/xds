import { arrowDown, arrowUp, arrowUpDown } from "@acme/tokens/icons";
import { memo, useMemo, useState } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Checkbox } from "./Checkbox.tsx";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { useLatest } from "./motion.ts";
import { Pagination } from "./Pagination.tsx";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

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
export type TableRow = { id: string; cells: readonly string[] };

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

/**
 * Rows of data under a row of column headers, to read and compare across. The columns share
 * the width by their longest text, and a cell's text wraps. The header of a sortable column is a button that asks for
 * the rows sorted by it, ascending first and then the other way; the header they are sorted by
 * shows an arrow, and a screen reader hears the order after its name. The rows are shown in the
 * order given.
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
  style,
}: TableProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const [internalPage, setInternalPage] = useState(1);

  const total = totalRows ?? rows.length;
  const pageCount = pageSize && pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  const activePage = Math.max(1, Math.min(pageCount, page ?? internalPage));
  const visibleRows =
    pageSize && pageSize > 0 && totalRows === undefined
      ? rows.slice((activePage - 1) * pageSize, activePage * pageSize)
      : rows;
  const selectedSet = useMemo(() => new Set(selectedRows ?? []), [selectedRows]);
  const selectedVisibleCount = visibleRows.filter((row) => selectedSet.has(row.id)).length;
  const allChecked = visibleRows.length > 0 && selectedVisibleCount === visibleRows.length;
  const someChecked = selectedVisibleCount > 0 && selectedVisibleCount < visibleRows.length;
  const resolvedSelectAll = selectAllLabel ?? labels.selectAll;
  const resolvedSelectRow = selectRowLabel ?? labels.selectRow;
  const selectionRef = useLatest({ selectedRows, onSelectedRowsChange });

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
    const current = cur ?? [];
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    emit?.(next);
  };

  const handlePageChange = (nextPage: number) => {
    if (page === undefined) setInternalPage(nextPage);
    onPageChange?.(nextPage);
  };

  const weights = useMemo(() => columnWeights(columns, visibleRows), [columns, visibleRows]);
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
      <View role="row" style={[styles.row, { backgroundColor: colors.tableHeaderBackground }]}>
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
        {columns.map((column, index) => {
          const flex = { flex: weights[index] };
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
      {visibleRows.length === 0 && empty !== undefined ? (
        <View role="row" style={[styles.row, styles.divided, { borderColor: colors.tableBorder }]}>
          <Text tone="secondary" style={styles.empty}>
            {empty}
          </Text>
        </View>
      ) : (
        visibleRows.map((row) => (
          <Row
            key={row.id}
            row={row}
            columns={columns}
            weights={weights}
            selectable={selectable}
            selected={selectable && selectedSet.has(row.id)}
            selectRowLabel={resolvedSelectRow}
            onToggle={toggleRow}
          />
        ))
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
  columns: readonly TableColumn[];
  weights: readonly number[];
  selectable: boolean;
  selected: boolean;
  selectRowLabel: string;
  onToggle: (id: string) => void;
};

/** A row: drawn again only when its own cells or the columns change. */
const Row = memo(
  ({ row, columns, weights, selectable, selected, selectRowLabel, onToggle }: RowProps) => {
    const styles = useStyles();
    const colors = useColors();
    return (
      <View
        role="row"
        style={[
          styles.row,
          styles.divided,
          { borderColor: colors.tableBorder },
          selected && { backgroundColor: colors.tableHeaderBackground },
        ]}
      >
        {selectable ? (
          <View role="cell" style={styles.selectCell}>
            <Checkbox
              label={`${selectRowLabel} ${row.cells[0] ?? row.id}`}
              checked={selected}
              onChange={() => onToggle(row.id)}
            />
          </View>
        ) : null}
        {columns.map((column, index) => (
          <View key={column.key} role="cell" style={[styles.cell, { flex: weights[index] }]}>
            <Text
              tone="inherit"
              style={[column.align === "end" && styles.end, { color: colors.tableText }]}
            >
              {row.cells[index]}
            </Text>
          </View>
        ))}
      </View>
    );
  },
);

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    // A card's corners: a table is a card of rows.
    frame: {
      alignSelf: "stretch",
      overflow: "hidden",
      borderWidth: border.width.thin,
      borderRadius: radius.lg,
    },
    row: { flexDirection: "row" },
    divided: { borderTopWidth: border.width.thin },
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
