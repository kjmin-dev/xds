import { arrowDown, arrowUp, gripVertical } from "@acme/tokens/icons";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  type HostInstance,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from "react-native-gesture-handler";
import { useSheetPan } from "./BottomSheet.tsx";
import { edgeScroll, scrollStep } from "./edgeScroll.ts";
import { Icon } from "./Icon.tsx";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import {
  type Scroller,
  scrollerOf,
  spring,
  triggerHaptic,
  useAnimated,
  useLatest,
  useReducedMotion,
} from "./motion.ts";
import {
  dropIndex,
  movedIds,
  movedOrder,
  nextPlace,
  type RowPlace,
  rowTops,
} from "./sortableDrag.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type SortableListItem = {
  id: string;
  label: string;
  description?: string;
  /** The row stays at its place in the list. The others are put in order around it. */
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
  /** Called with the reordered item ids: once as a dragged row is let go, or with each press. */
  onReorder?: (ids: string[]) => void;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/** What the list keeps of a row that is drawn. */
type DrawnRow = {
  place: RowPlace;
  /** How far the row is drawn from its place. */
  shift: Animated.Value;
  /** Gives the screen reader's focus to the button that moves the row this way. */
  focus: (delta: -1 | 1) => void;
};

/** A row in the hand. */
type Drag = {
  id: string;
  ids: readonly string[];
  places: readonly RowPlace[];
  from: number;
  to: number;
  /** How far the finger went, and how far the page scrolled under it. */
  finger: number;
  scrolled: number;
};

const orderOf = ({ places, from, to }: Drag) =>
  movedOrder(
    places.map((place) => place.fixed === true),
    from,
    to,
  );

type RowProps = {
  item: SortableListItem;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  /** Drawn over the others, as it is or was the one in the hand. */
  lifted: boolean;
  held: boolean;
  listDisabled: boolean;
  moveUpLabel: string;
  moveDownLabel: string;
  onMove: (index: number, delta: -1 | 1) => void;
  onDrawn: (id: string, row: DrawnRow) => () => void;
  onLift: (id: string) => void;
  onDrag: (by: number, y: number) => void;
  onDrop: (canceled: boolean) => void;
};

const SortableRow = memo(
  ({
    item,
    index,
    isFirst,
    isLast,
    lifted,
    held,
    listDisabled,
    moveUpLabel,
    moveDownLabel,
    onMove,
    onDrawn,
    onLift,
    onDrag,
    onDrop,
  }: RowProps) => {
    const styles = useStyles();
    const colors = useColors();
    const sheetPan = useSheetPan();
    const rowDisabled = listDisabled || item.disabled === true;
    const shift = useAnimated(0);
    const [place] = useState<RowPlace>(() => ({ top: 0, height: 0 }));
    const placeRef = useRef(place);
    const upRef = useRef<HostInstance>(null);
    const downRef = useRef<HostInstance>(null);

    useLayoutEffect(
      () =>
        onDrawn(item.id, {
          place: placeRef.current,
          shift,
          focus: (delta) => {
            // At an end of the list the button that got the row there has nothing left to do.
            const up = (delta === -1 && !isFirst) || isLast;
            // An IconButton takes no ref. The view it is pressed on is inside the one it scales.
            const view = (up ? upRef : downRef).current?.firstElementChild?.firstElementChild as
              | HostInstance
              | null
              | undefined;
            if (view) AccessibilityInfo.sendAccessibilityEvent(view, "focus");
          },
        }),
      [item.id, isFirst, isLast, shift, onDrawn],
    );

    const pan = usePanGesture({
      enabled: !rowDisabled,
      // In a sheet, a drag on the handle moves the row and not the sheet.
      block: sheetPan,
      minDistance: 0,
      disableReanimated: true,
      onActivate: () => onLift(item.id),
      onUpdate: (event) => onDrag(event.translationY, event.absoluteY),
      onFinalize: (event) => onDrop(event.canceled),
    });

    return (
      <Animated.View
        role="listitem"
        onLayout={({ nativeEvent: { layout } }) => {
          placeRef.current.top = layout.y;
          placeRef.current.height = layout.height;
        }}
        style={[
          styles.row,
          held && styles.held,
          {
            backgroundColor: held ? colors.backgroundRaised : colors.backgroundSurface,
            borderColor: colors.borderDefault,
            opacity: rowDisabled ? 0.6 : 1,
            zIndex: lifted ? 1 : 0,
            transform: [{ translateY: shift }],
          },
        ]}
      >
        <GestureDetector gesture={pan}>
          <View
            collapsable={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.handle}
          >
            <Icon
              icon={gripVertical}
              size="md"
              color={rowDisabled ? colors.textDisabled : colors.textSecondary}
            />
          </View>
        </GestureDetector>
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
          <View ref={upRef} collapsable={false}>
            <IconButton
              icon={arrowUp}
              label={`${moveUpLabel}: ${item.label}`}
              variant="ghost"
              size="sm"
              disabled={rowDisabled || isFirst}
              onPress={() => onMove(index, -1)}
            />
          </View>
          <View ref={downRef} collapsable={false}>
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
      </Animated.View>
    );
  },
);

/**
 * A list a person puts in order: by dragging a row by its handle, with the others making room for
 * it, or with the buttons on each row. A drag near the edge of the page scrolls it. A disabled
 * row stays at its place in the list.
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
  const { motion } = useTheme();
  const reduced = useReducedMotion();
  const listRef = useRef<HostInstance>(null);
  const rows = useRef(new Map<string, DrawnRow>());
  const drag = useRef<Drag | undefined>(undefined);
  const scroll = useRef<{ view: Scroller; top: number; y: number } | undefined>(undefined);
  // A row let go, and where it was drawn then: it goes on from there to its new place.
  const drop = useRef<{ id: string; order: string; from: number } | undefined>(undefined);
  // A row a button moved, which keeps the screen reader's focus.
  const pressed = useRef<{ id: string; delta: -1 | 1 } | undefined>(undefined);
  const [held, setHeld] = useState<string>();
  const [lifted, setLifted] = useState<string>();
  const order = items.map((item) => item.id).join("\n");
  const fixed = items.map((item) => item.disabled === true);

  // Moved from JavaScript: the shifts are taken back in the same frame as React Native lays the
  // rows out in their new order, and a native animation would be a frame off.
  const move = (value: Animated.Value, to: number) => {
    if (reduced) value.setValue(to);
    else {
      Animated.spring(value, {
        toValue: to,
        ...spring(motion.spring.default),
        useNativeDriver: false,
      }).start();
    }
  };

  const follow = (now: Drag) => {
    const by = now.finger + now.scrolled;
    rows.current.get(now.id)?.shift.setValue(by);
    const to = dropIndex(now.places, now.from, by);
    if (to === now.to) return;
    now.to = to;
    triggerHaptic("selection");
    const tops = rowTops(now.places, orderOf(now));
    now.ids.forEach((id, index) => {
      const row = rows.current.get(id);
      const place = now.places[index];
      if (row && place && id !== now.id) move(row.shift, (tops[index] ?? place.top) - place.top);
    });
  };

  const latestRef = useLatest({ items, disabled, onReorder, follow });

  const onDrawn = useCallback((id: string, row: DrawnRow) => {
    rows.current.set(id, row);
    return () => {
      if (rows.current.get(id) === row) rows.current.delete(id);
    };
  }, []);

  const onLift = useCallback(
    (id: string) => {
      const ids = latestRef.current.items.map((item) => item.id);
      const from = ids.indexOf(id);
      const places = latestRef.current.items.map((item) => ({
        ...(rows.current.get(item.id)?.place ?? { top: 0, height: 0 }),
        fixed: item.disabled === true,
      }));
      drag.current = { id, ids, places, from, to: from, finger: 0, scrolled: 0 };
      const view = scrollerOf(listRef.current);
      scroll.current = view && { view, top: view.scrollTop, y: Number.NaN };
      setHeld(id);
      setLifted(id);
      triggerHaptic("impactLight");
    },
    [latestRef],
  );
  const onDrag = useCallback(
    (by: number, y: number) => {
      const now = drag.current;
      if (!now) return;
      now.finger = by;
      if (scroll.current) scroll.current.y = y;
      latestRef.current.follow(now);
    },
    [latestRef],
  );
  const onDrop = useCallback(
    (canceled: boolean) => {
      const now = drag.current;
      if (!now) return;
      drag.current = undefined;
      if (canceled) now.to = now.from;
      const order = orderOf(now);
      const ids = movedIds(now.ids, order);
      const top = (now.places[now.from]?.top ?? 0) + now.finger + now.scrolled;
      drop.current = {
        id: now.id,
        order: (ids ?? now.ids).join("\n"),
        from: top - (rowTops(now.places, order)[now.from] ?? top),
      };
      setHeld(undefined);
      if (ids) latestRef.current.onReorder?.(ids);
    },
    [latestRef],
  );
  const onMove = useCallback(
    (index: number, delta: -1 | 1) => {
      const { items: current, onReorder: notify, disabled: off } = latestRef.current;
      const fixed = current.map((item) => item.disabled === true);
      const to = nextPlace(fixed, index, delta);
      const ids =
        to === undefined
          ? undefined
          : movedIds(
              current.map((item) => item.id),
              movedOrder(fixed, index, to),
            );
      const id = current[index]?.id;
      if (off || !ids || id === undefined) return;
      pressed.current = { id, delta };
      notify?.(ids);
    },
    [latestRef],
  );

  const settleRef = useLatest(() => {
    const now = drag.current;
    if (now && now.ids.join("\n") !== order) {
      // The app changed the rows under the finger, and the places it knows are of other rows.
      drag.current = undefined;
      setHeld(undefined);
    }
    if (drag.current) return;
    const dropped = drop.current;
    drop.current = undefined;
    // In the order the rows were let go in, each is where it was drawn, but for the one in the
    // hand. An app that keeps another order has them go back.
    const settled = dropped?.order === order;
    rows.current.forEach(({ shift }, id) => {
      if (settled) shift.setValue(id === dropped.id ? dropped.from : 0);
      if (!settled || id === dropped.id) move(shift, 0);
    });
  });
  useLayoutEffect(() => {
    settleRef.current();
  }, [order, held, settleRef]);

  useEffect(() => {
    const moved = pressed.current;
    pressed.current = undefined;
    if (moved) rows.current.get(moved.id)?.focus(moved.delta);
  }, [order]);

  useEffect(() => {
    if (held === undefined) return;
    let frame = 0;
    const tick = () => {
      const now = drag.current;
      const at = scroll.current;
      if (now && at && !Number.isNaN(at.y)) {
        const { y, height } = at.view.getBoundingClientRect();
        const furthest = Math.max(0, at.view.scrollHeight - height);
        const top = scrollStep(at.top, edgeScroll(at.y, y, y + height), furthest);
        if (top !== at.top) {
          now.scrolled += top - at.top;
          at.top = top;
          at.view.scrollTo({ y: top, animated: false });
          latestRef.current.follow(now);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [held, latestRef]);

  return (
    // Its own root, so that an app needs none around it. Inside another it does nothing.
    <GestureHandlerRootView style={[styles.root, style]}>
      <View ref={listRef} role="list" accessibilityLabel={label} style={styles.list}>
        {items.map((item, index) => (
          <SortableRow
            key={item.id}
            item={item}
            index={index}
            isFirst={nextPlace(fixed, index, -1) === undefined}
            isLast={nextPlace(fixed, index, 1) === undefined}
            lifted={item.id === lifted}
            held={item.id === held}
            listDisabled={disabled}
            moveUpLabel={moveUpLabel ?? labels.moveUp}
            moveDownLabel={moveDownLabel ?? labels.moveDown}
            onMove={onMove}
            onDrawn={onDrawn}
            onLift={onLift}
            onDrag={onDrag}
            onDrop={onDrop}
          />
        ))}
      </View>
    </GestureHandlerRootView>
  );
}

const useStyles = themed(({ border, radius, shadow, size, space }) =>
  StyleSheet.create({
    root: {
      width: "100%",
    },
    list: {
      gap: space[2],
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
      paddingEnd: space[3],
      paddingVertical: space[2],
      borderWidth: border.width.thin,
      borderRadius: radius.md,
    },
    held: {
      shadowColor: shadow.raised.color,
      shadowOffset: { width: shadow.raised.offsetX, height: shadow.raised.offsetY },
      shadowRadius: shadow.raised.blur,
      shadowOpacity: 1,
      elevation: 4,
    },
    handle: {
      minWidth: size.touch.targetMin,
      minHeight: size.touch.targetMin,
      alignItems: "center",
      justifyContent: "center",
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
