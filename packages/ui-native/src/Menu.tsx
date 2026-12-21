import { check } from "@acme/tokens/icons";
import {
  cloneElement,
  Fragment,
  memo,
  type ReactElement,
  type ReactNode,
  useCallback,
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
import { BottomSheet, useSheetList } from "./BottomSheet.tsx";
import { Icon, type IconGlyph } from "./Icon.tsx";
import { contextMenuActions, opensContextMenu, type TriggerAction } from "./menuTrigger.ts";
import { useLatest } from "./motion.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { MenuLongPress, MenuOpen, themed, useColors, useControl } from "./theme.ts";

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
      /** Called when the person chooses the item. The menu closes itself. */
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
 * bottom sheet: choosing one calls its `onSelect` and closes the sheet; a tap outside, a drag
 * down or the back button closes it without choosing.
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
      if (!item || item.type === "separator") return;
      item.onSelect();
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
      <BottomSheet open={open} onClose={() => setOpen(false)} title={label} style={style}>
        <MenuList
          role="menu"
          label={label}
          rows={items}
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
      </BottomSheet>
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
  renderRow,
  startAt,
}: {
  /** `menu` for a Menu; `list` for Select's options, where native platforms have no listbox. */
  role: "menu" | "list";
  label: string;
  rows: readonly Row[];
  /** What tells a row from the others. Its place in the list, unless the rows have a name. */
  rowKey?: (row: Row, index: number) => string;
  renderRow: (row: Row, index: number) => ReactNode;
  /**
   * A row to have in sight as the list opens, such as the chosen one of many, with two rows
   * above it. The rows are taken to be a list row tall, as rows of one line are.
   */
  startAt?: number | undefined;
}) {
  const styles = useStyles();
  const { height } = useWindowDimensions();
  const rowHeight = useControl().listRow;
  const listRef = useRef<FlatList<Row>>(null);
  // No row is lower than a list row, so more rows than fill the screen scroll for certain, in a
  // list exactly half the screen tall. That is known before any row is measured, so the sheet
  // has its height from its first frame.
  const long = rows.length * rowHeight > height;
  const first = startAt === undefined ? 0 : Math.max(0, Math.min(startAt - 2, rows.length - 1));
  // A drag down on the list at its top moves the sheet; anywhere else it scrolls the list. A list
  // that opens on a row further down is not at its top.
  const sheetList = useSheetList(first > 0);
  if (long) {
    return (
      <FlatList
        role={role}
        accessibilityLabel={label}
        data={rows}
        keyExtractor={rowKey}
        getItemLayout={(_data, index) => ({
          length: rowHeight,
          offset: rowHeight * index,
          index,
        })}
        renderItem={({ item, index }) => renderRow(item, index)}
        // Enough rows to fill the list as it opens, and a few screens of them around those in
        // sight from then on.
        initialNumToRender={Math.ceil(height / 2 / rowHeight) + 2}
        {...(first > 0 && {
          initialScrollIndex: first,
          // A row taller than a list row puts the one asked for a little lower; the list then
          // scrolls to it where it is measured.
          onScrollToIndexFailed: ({ index }: { index: number }) => {
            listRef.current?.scrollToOffset({ offset: index * rowHeight, animated: false });
          },
        })}
        ref={listRef}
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
      contentOffset={{ x: 0, y: first * rowHeight }}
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
