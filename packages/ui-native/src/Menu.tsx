import { check } from "@acme/tokens/icons";
import {
  cloneElement,
  Fragment,
  memo,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  type AccessibilityActionEvent,
  Pressable,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { FlatList, ScrollView } from "react-native-gesture-handler";
import { DepartingSheet, useSheetList } from "./BottomSheet.tsx";
import { Icon, type IconGlyph } from "./Icon.tsx";
import { type MenuRowKind, menuRowOffsets } from "./menuRows.ts";
import { contextMenuActions, opensContextMenu, type TriggerAction } from "./menuTrigger.ts";
import { useLatest } from "./motion.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { MenuLongPress, MenuOpen, themed, useColors, useControl, useTheme } from "./theme.ts";

export type MenuItem =
  | {
      /** A line between two groups of items. */
      type: "separator";
    }
  | {
      type?: never;
      label: string;
      /** An icon before the label. */
      icon?: IconGlyph;
      shortcut?: string;
      /**
       * Called when the person chooses the item, once the menu has closed itself and is gone, so
       * that it can open a dialog or another sheet.
       */
      onSelect: () => void;
      /** An item that destroys something. */
      danger?: boolean;
      /** Shown, and does nothing. */
      disabled?: boolean;
      /** The current choice among the items: a check mark is drawn at its end. */
      selected?: boolean;
    };

export type MenuProps = {
  /**
   * The control that opens the menu, usually a Button or an IconButton. The menu takes over its
   * `onPress`; a Button or an IconButton also tells a screen reader whether the menu is open.
   */
  trigger: ReactElement<{
    onPress?: (() => void) | undefined;
    onLongPress?: () => void;
    accessibilityActions?: readonly TriggerAction[] | undefined;
    onAccessibilityAction?: ((event: AccessibilityActionEvent) => void) | undefined;
  }>;
  triggerMode?: "press" | "context";
  /** Names the menu. It is the title of the sheet the items are in. */
  label: string;
  items: readonly MenuItem[];
  /**
   * The edge of the trigger a popup lines up with, where the menu is a popup. Here the menu is
   * a sheet across the bottom of the screen, so this changes nothing.
   */
  align?: "start" | "end";
  /** Starts open, for a preview or a screenshot. */
  defaultOpen?: boolean;
  /** Put on the sheet the items are in, as BottomSheet takes it. */
  style?: StyleProp<ViewStyle>;
};

/**
 * A list of actions that opens from a control. On a touch screen the items are rows of a
 * bottom sheet: choosing one closes the sheet and then calls its `onSelect`; a tap outside, a
 * drag down or the back button closes it without choosing.
 */
export function Menu({
  trigger,
  triggerMode = "press",
  label,
  items,
  defaultOpen = false,
  style,
}: MenuProps) {
  const styles = useStyles();
  const colors = useColors();
  const [open, setOpen] = useState(defaultOpen);
  const pressKey = triggerMode === "context" ? "onLongPress" : "onPress";
  // The item that was chosen, until the sheet is gone.
  const chosen = useRef<{ onSelect: () => void } | null>(null);
  const handOver = useCallback(() => {
    const item = chosen.current;
    chosen.current = null;
    item?.onSelect();
  }, []);
  useEffect(
    () => () => {
      // A menu taken away while it closes still owes the app the choice. A frame later its window
      // is away with it.
      if (chosen.current) requestAnimationFrame(handOver);
    },
    [handOver],
  );
  useEffect(() => {
    // Opened again before the sheet was gone.
    if (open) handOver();
  }, [open, handOver]);
  const activate = () => {
    trigger.props[pressKey]?.();
    setOpen(true);
  };
  // One function for every row and every render, so that a row is drawn again only when what
  // it shows changes.
  const latestRef = useLatest(items);
  const select = useCallback(
    (index: number) => {
      const item = latestRef.current[index];
      // The rows can still be pressed while the sheet is on its way out.
      if (!item || item.type === "separator" || chosen.current) return;
      chosen.current = item;
      setOpen(false);
    },
    [latestRef],
  );
  return (
    <>
      <MenuOpen value={open}>
        <MenuLongPress value={triggerMode === "context" ? { label, open: activate } : undefined}>
          {cloneElement(
            trigger,
            triggerMode === "context"
              ? {
                  onLongPress: activate,
                  // A Button takes these from MenuLongPress; a trigger of the app's own, such
                  // as a Pressable, takes them here.
                  accessibilityActions: contextMenuActions(
                    label,
                    trigger.props.accessibilityActions,
                  ),
                  onAccessibilityAction: (event: AccessibilityActionEvent) => {
                    if (opensContextMenu(event.nativeEvent.actionName)) activate();
                    else trigger.props.onAccessibilityAction?.(event);
                  },
                }
              : { onPress: activate },
          )}
        </MenuLongPress>
      </MenuOpen>
      <DepartingSheet
        open={open}
        onClose={() => setOpen(false)}
        onGone={handOver}
        title={label}
        style={style}
      >
        <MenuList
          role="menu"
          label={label}
          rows={items}
          rowKind={itemKind}
          renderRow={(item, index) =>
            item.type === "separator" ? (
              <View style={[styles.separator, { backgroundColor: colors.menuBorder }]} />
            ) : (
              <MenuRow
                role="menuitem"
                label={item.label}
                icon={item.icon}
                danger={item.danger === true}
                disabled={item.disabled === true}
                selected={item.selected === true}
                index={index}
                onPress={select}
              />
            )
          }
        />
      </DepartingSheet>
    </>
  );
}

/**
 * The rows of a sheet that holds a menu, or Select's options. A list taller than half the
 * screen scrolls inside the sheet, which then still leaves the screen behind it in sight.
 *
 * The rows are drawn here, from `rows`, and so only while the sheet is open: a closed Select
 * with hundreds of options costs none of them. A list long enough to scroll well past the
 * screen draws only the rows near the ones in sight.
 */
export function MenuList<Row>({
  role,
  label,
  rows,
  rowKey = byIndex,
  rowKind,
  renderRow,
  startAt,
}: {
  /** `menu` for a Menu; `list` for Select's options, where native platforms have no listbox. */
  role: "menu" | "list";
  label: string;
  rows: readonly Row[];
  /** What tells a row from the others. Its place in the list, unless the rows have a name. */
  rowKey?: (row: Row, index: number) => string;
  /**
   * What a row is, where that settles its height; `undefined` for a row that has to be measured,
   * as one with a description. A long list places its rows ahead of drawing them when it knows
   * every one's height, and measures them otherwise.
   */
  rowKind?: (row: Row) => MenuRowKind | undefined;
  renderRow: (row: Row, index: number) => ReactNode;
  /**
   * A row to have in sight as the list opens, such as the chosen one of many, with two rows
   * above it.
   */
  startAt?: number | undefined;
}) {
  const styles = useStyles();
  const { height, fontScale } = useWindowDimensions();
  const theme = useTheme();
  const rowHeight = useControl().listRow;
  const listRef = useRef<FlatList<Row>>(null);
  const opened = useRef(false);
  const { offsets, exact } = menuRowOffsets(
    rows.map((row) => rowKind?.(row)),
    theme,
    fontScale,
  );
  const offsetOf = (index: number) => offsets[index] ?? 0;
  // Rows that together are taller than the screen scroll for certain, in a list exactly half the
  // screen tall. That is known before any row is measured, so the sheet has its height from its
  // first frame.
  const long = offsetOf(rows.length) > height;
  const first = startAt === undefined ? 0 : Math.max(0, Math.min(startAt - 2, rows.length - 1));
  // A drag down on the list at its top moves the sheet; anywhere else it scrolls the list. A list
  // that opens on a row further down is not at its top.
  const sheetList = useSheetList(first > 0);
  if (long) {
    // Enough rows to fill the list as it opens.
    const filling = Math.ceil(height / 2 / rowHeight) + 2;
    // Where a row lies that has to be measured is known once those above it are drawn, so the
    // list then opens with them, and scrolls to the row when it is laid out.
    const measured = !exact && first > 0;
    const scrollToFirst = () => {
      if (opened.current) return;
      opened.current = true;
      listRef.current?.scrollToIndex({ index: first, animated: false });
    };
    return (
      <FlatList
        role={role}
        accessibilityLabel={label}
        data={rows}
        keyExtractor={rowKey}
        {...(exact && {
          getItemLayout: (_data: unknown, index: number) => ({
            length: offsetOf(index + 1) - offsetOf(index),
            offset: offsetOf(index),
            index,
          }),
        })}
        renderItem={({ item, index }) =>
          measured && index === first ? (
            <View onLayout={scrollToFirst}>{renderRow(item, index)}</View>
          ) : (
            renderRow(item, index)
          )
        }
        initialNumToRender={measured ? first + filling : filling}
        {...(exact && first > 0 && { initialScrollIndex: first })}
        // The list has not taken the row's own place in yet: the estimate is close to it.
        onScrollToIndexFailed={({ index }) => {
          listRef.current?.scrollToOffset({ offset: offsetOf(index), animated: false });
        }}
        ref={listRef}
        // A few screens of rows around those in sight.
        windowSize={5}
        style={[styles.items, { height: height / 2 }]}
        {...sheetList}
      />
    );
  }
  return (
    <ScrollView
      role={role}
      // ScrollView hands its props to the native view as they are, and only View, Pressable,
      // Text, TextInput and Image turn `aria-label` into the label a screen reader reads.
      accessibilityLabel={label}
      // A list shorter than its room stays put rather than rubber-banding under a finger.
      alwaysBounceVertical={false}
      contentOffset={{ x: 0, y: offsetOf(first) }}
      style={[styles.items, { maxHeight: height / 2 }]}
      {...sheetList}
    >
      {rows.map((row, index) => (
        <Fragment key={rowKey(row, index)}>{renderRow(row, index)}</Fragment>
      ))}
    </ScrollView>
  );
}

// Menu's items have no identity of their own, and a menu does not reorder while it is open.
const byIndex = (_: unknown, index: number) => String(index);

const itemKind = (item: MenuItem): MenuRowKind =>
  item.type === "separator" ? "separator" : "line";

export type MenuRowProps = {
  label: string;
  /** A line under the label, for an option that needs one. */
  description?: string | undefined;
  /** An icon before the label. */
  icon?: IconGlyph | undefined;
  danger?: boolean;
  disabled?: boolean;
  /** The current choice: a check mark is drawn at its end. */
  selected?: boolean;
  /**
   * `menuitem` in a Menu. Select's options are buttons that say whether they are selected, or,
   * in a select of several, check boxes that say whether they are checked.
   */
  role: "menuitem" | "button" | "checkbox";
  /** The row's place in the list, which `onPress` is called with. */
  index: number;
  /** The same function for every row, so that a row whose props are the same is not drawn again. */
  onPress: (index: number) => void;
};

/** One row of a MenuList. */
export const MenuRow = memo(
  ({
    label,
    description,
    icon,
    danger = false,
    disabled = false,
    selected = false,
    role,
    index,
    onPress,
  }: MenuRowProps) => {
    const styles = useStyles();
    const colors = useColors();
    const text = disabled
      ? colors.menuTextDisabled
      : danger
        ? colors.menuDangerText
        : colors.menuText;
    const iconColor = disabled || danger ? text : colors.menuIcon;
    return (
      <Pressable
        role={role}
        aria-disabled={disabled}
        {...(role === "checkbox" ? { "aria-checked": selected } : { "aria-selected": selected })}
        disabled={disabled}
        onPress={() => onPress(index)}
        style={({ pressed }) => [
          styles.item,
          pressed && {
            backgroundColor: danger
              ? colors.menuDangerBackgroundHover
              : colors.menuItemBackgroundPressed,
          },
        ]}
      >
        {icon && <Icon icon={icon} size="md" color={iconColor} />}
        <View style={styles.label}>
          <Text tone="inherit" numberOfLines={1} style={{ color: text }}>
            {label}
          </Text>
          {description && (
            <Text
              variant="detail"
              tone="inherit"
              style={{ color: disabled ? colors.menuTextDisabled : colors.textSecondary }}
            >
              {description}
            </Text>
          )}
        </View>
        {/* A mark, so the current choice does not depend on color. */}
        {selected && <Icon icon={check} size="md" color={text} />}
      </Pressable>
    );
  },
);

const useStyles = themed(({ border, radius, space, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    // The rows reach past the sheet's padding by their own, so their text lines up with the
    // sheet's title and their highlight stays clear of the sheet's round corners.
    items: {
      // A scroll view grows into its parent's room by default; this one is as tall as its rows.
      flexGrow: 0,
      marginHorizontal: -space[3],
    },
    item: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[3],
      minHeight: control.listRow,
      paddingHorizontal: space[3],
      paddingVertical: space[2],
      borderRadius: radius.md,
    },
    label: {
      flex: 1,
      gap: space["0_5"],
    },
    separator: {
      height: border.width.thin,
      marginVertical: space[1],
      marginHorizontal: space[3],
    },
  });
});
