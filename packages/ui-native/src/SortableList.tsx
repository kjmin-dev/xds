import { arrowDown, arrowUp } from "@acme/tokens/icons";
import { memo, useCallback } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import { useLatest } from "./motion.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type SortableListItem = {
  id: string;
  label: string;
  description?: string;
  disabled?: boolean;
};

export type SortableListProps = {
  /** Accessible name for the reorderable list. */
  label: string;
  /** Ordered items to display. */
  items: readonly SortableListItem[];
  /** Disables reordering across the entire list. */
  disabled?: boolean;
  /** Label for the move-up button. Falls back to `Labels.moveUp`. */
  moveUpLabel?: string;
  /** Label for the move-down button. Falls back to `Labels.moveDown`. */
  moveDownLabel?: string;
  /** Called with the reordered item ids. */
  onReorder?: (ids: string[]) => void;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

function reorderIds(
  items: readonly SortableListItem[],
  fromIndex: number,
  toIndex: number,
): string[] {
  const ids = items.map((item) => item.id);
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= ids.length ||
    toIndex >= ids.length ||
    fromIndex === toIndex
  ) {
    return ids;
  }
  const [moved] = ids.splice(fromIndex, 1);
  if (moved !== undefined) ids.splice(toIndex, 0, moved);
  return ids;
}

type RowProps = {
  item: SortableListItem;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  listDisabled: boolean;
  moveUpLabel: string;
  moveDownLabel: string;
  onMove: (index: number, delta: -1 | 1) => void;
};

function SortableRowImpl({
  item,
  index,
  isFirst,
  isLast,
  listDisabled,
  moveUpLabel,
  moveDownLabel,
  onMove,
}: RowProps) {
  const styles = useStyles();
  const colors = useColors();
  const rowDisabled = listDisabled || item.disabled === true;

  return (
    <View
      role="listitem"
      style={[
        styles.row,
        {
          backgroundColor: colors.backgroundSurface,
          borderColor: colors.borderDefault,
          opacity: rowDisabled ? 0.6 : 1,
        },
      ]}
    >
      <View style={styles.text}>
        <Text variant="body" tone={rowDisabled ? "secondary" : "primary"} numberOfLines={1}>
          {item.label}
        </Text>
        {item.description !== undefined && (
          <Text variant="detail" tone="secondary" numberOfLines={2}>
            {item.description}
          </Text>
        )}
      </View>
      <View style={styles.actions}>
        <IconButton
          icon={arrowUp}
          label={`${moveUpLabel}: ${item.label}`}
          variant="ghost"
          size="sm"
          disabled={rowDisabled || isFirst}
          onPress={() => onMove(index, -1)}
        />
        <IconButton
          icon={arrowDown}
          label={`${moveDownLabel}: ${item.label}`}
          variant="ghost"
          size="sm"
          disabled={rowDisabled || isLast}
          onPress={() => onMove(index, 1)}
        />
      </View>
    </View>
  );
}

const SortableRow = memo(SortableRowImpl);

/**
 * Reorderable list with accessible move-up and move-down controls for each item.
 */
export function SortableList({
  label,
  items,
  disabled = false,
  moveUpLabel,
  moveDownLabel,
  onReorder,
  style,
}: SortableListProps) {
  const styles = useStyles();
  const labels = useLabels();
  const resolvedMoveUp = moveUpLabel ?? labels.moveUp;
  const resolvedMoveDown = moveDownLabel ?? labels.moveDown;

  const latestRef = useLatest({ items, onReorder, disabled });
  const handleMove = useCallback(
    (index: number, delta: -1 | 1) => {
      const { items: current, onReorder: notify, disabled: isDisabled } = latestRef.current;
      if (isDisabled) return;
      const target = index + delta;
      if (target < 0 || target >= current.length) return;
      notify?.(reorderIds(current, index, target));
    },
    [latestRef],
  );

  return (
    <View role="list" aria-label={label} style={[styles.root, style]}>
      {items.map((item, index) => (
        <SortableRow
          key={item.id}
          item={item}
          index={index}
          isFirst={index === 0}
          isLast={index === items.length - 1}
          listDisabled={disabled}
          moveUpLabel={resolvedMoveUp}
          moveDownLabel={resolvedMoveDown}
          onMove={handleMove}
        />
      ))}
    </View>
  );
}

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      width: "100%",
      gap: space[2],
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[3],
      paddingHorizontal: space[3],
      paddingVertical: space[2],
      borderWidth: border.width.thin,
      borderRadius: radius.md,
    },
    text: {
      flex: 1,
      gap: space["0_5"],
    },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
    },
  }),
);
