import { arrowDown, arrowUp, arrowUpDown } from "@acme/tokens/icons";
import { memo } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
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
export function columnWeights(
  columns: readonly TableColumn[],
  rows: readonly TableRow[],
): number[] {
  return columns.map(
    (column, index) =>
      Math.max(
        column.label.length + (column.sortable ? 2 : 0),
        ...rows.flatMap((row) => (row.cells[index] ?? "").split(" ").map((word) => word.length)),
      ) + 4,
  );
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
  style,
}: TableProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const weights = columnWeights(columns, rows);
  return (
    <View
      role="table"
      aria-label={label}
      style={[
        styles.frame,
        { borderColor: colors.tableBorder, backgroundColor: colors.tableBackground },
        style,
      ]}
    >
      <View role="row" style={[styles.row, { backgroundColor: colors.tableHeaderBackground }]}>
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
      {rows.length === 0 && empty !== undefined ? (
        <View role="row" style={[styles.row, styles.divided, { borderColor: colors.tableBorder }]}>
          <Text tone="secondary" style={styles.empty}>
            {empty}
          </Text>
        </View>
      ) : (
        rows.map((row) => <Row key={row.id} row={row} columns={columns} weights={weights} />)
      )}
    </View>
  );
}

type RowProps = {
  row: TableRow;
  columns: readonly TableColumn[];
  weights: readonly number[];
};

/** A row: drawn again only when its own cells or the columns change. */
const Row = memo(({ row, columns, weights }: RowProps) => {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View role="row" style={[styles.row, styles.divided, { borderColor: colors.tableBorder }]}>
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
});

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
  }),
);
