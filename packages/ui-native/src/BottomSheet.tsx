import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  type PanGesture,
  usePanGesture,
} from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassMaterial, type Surface } from "./Glass";
import { PreviewGlassTier } from "./glassPreview.ts";
import { useLabels } from "./labels.ts";
import {
  settledSpring,
  useAnimated,
  useKeyboardHeight,
  useLatest,
  useReducedMotion,
} from "./motion.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { type Theme, themed, useColors, useTheme } from "./theme.ts";

export type BottomSheetProps = {
  surface?: Surface;
  open: boolean;
  /** Called when the person dismisses the sheet: a tap outside, a drag down, the back button. */
  onClose: () => void;
  title?: string;
  /** What a screen reader says for the area outside the sheet: `close` of `Labels`. */
  closeLabel?: string;
  /** Put on the sheet's surface, after its own look. Where it is and how it moves stay its own. */
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * A panel that slides up over the screen for a short task or a set of choices, and leaves the
 * screen behind it in place. It floats: a margin separates it from the screen edges, and all
 * four corners are rounded.
 *
 * A drag down anywhere on it, a button included, moves it with the finger: past a quarter of
 * its height, or on a flick, it closes, and otherwise it goes back. A press on a button is still
 * a press, and a drag across, as a slider's, stays the control's. A list in it that scrolls
 * (see `useSheetList`) scrolls with a drag up, and with a drag down once it is scrolled; at its
 * top, a drag down moves the sheet.
 */
export function BottomSheet(props: BottomSheetProps) {
  return <Sheet {...props} tall={false} />;
}

/**
 * A BottomSheet that takes most of the screen's height whatever its content's, for a list that
 * scrolls inside it: the content's column fills what the title leaves, so give the list
 * `flex: 1`, and draw it with `useSheetList`, so that a drag down on the list at its top moves
 * the sheet, as in a Menu's sheet.
 */
export function TallSheet(props: BottomSheetProps) {
  return <Sheet {...props} tall />;
}

/**
 * A BottomSheet that says when its window is gone, for a choice in it that may open another. On
 * iOS a window is presented from the screen, which presents one at a time: UIKit refuses one that
 * comes before the last is gone, and React Native neither tries again nor says so.
 *
 * `onGone` is called once after each closing, by the person or by the owner, when the way out has
 * played. Give it a function that stays the same. A sheet that is taken away does not call it.
 */
export function DepartingSheet(props: BottomSheetProps & { onGone: () => void }) {
  return <Sheet {...props} tall={false} />;
}

function Sheet({
  open,
  onClose,
  title,
  closeLabel: givenCloseLabel,
  surface = "solid",
  style,
  children,
  tall,
  onGone,
}: BottomSheetProps & { tall: boolean; onGone?: () => void }) {
  const styles = useStyles();
  const labels = useLabels();
  const closeLabel = givenCloseLabel ?? labels.close;
  const { motion, radius, space } = useTheme();
  const colors = useColors();
  const reduced = useReducedMotion();
  const probe = useContext(PreviewGlassTier);
  const onSheetEvent = surface === "glass" ? probe?.onSheetEvent : undefined;
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  // 0 is fully open, 1 fully off screen. The modal stays mounted until the way out has played.
  const progress = useAnimated(1);
  const position = useRef(1);
  const [mounted, setMounted] = useState(open);
  // Reset whenever the modal unmounts so every opening waits for the new native window to show
  // and measure its real height before the entrance spring starts.
  const [shown, setShown] = useState(false);
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);
  // The way out has played, and iOS is taking the window away. It tells of that only while the
  // Modal is still there.
  const [leaving, setLeaving] = useState(false);
  const height = measuredHeight ?? windowHeight;
  const ready = mounted && shown && measuredHeight !== null;
  const keyboard = useKeyboardHeight(mounted);
  // Normalized downward flick velocity (in progress units/sec) carried from a drag release into
  // the closing spring, then cleared once consumed.
  const releaseVelocity = useRef(0);

  // Each drag that let go asking to close counts here, so that the effect below runs again
  // even when the owner keeps the sheet open, and puts it back in place.
  const [releases, setReleases] = useState(0);

  useEffect(() => {
    if (!mounted) return;
    // Android can queue stopAnimation's getValue until the next Animated write. Waiting for
    // it before moving the sheet leaves both sides waiting. Subscribe ahead of the drag so
    // it can take over immediately, including halfway through an entrance or a return.
    const listener = progress.addListener(({ value }) => {
      position.current = value;
    });
    return () => progress.removeListener(listener);
  }, [mounted, progress]);

  const remove = useCallback(() => {
    setMounted(false);
    setShown(false);
    setMeasuredHeight(null);
    setLeaving(false);
  }, []);
  useEffect(() => {
    if (!open) return;
    // Opened again while its window was leaving, it starts over with another.
    if (leaving) remove();
    else setMounted(true);
  }, [open, leaving, mounted, remove]);
  // A window that never came up has nothing to take away, and iOS would not tell of it.
  const waits = Platform.OS === "ios" && onGone !== undefined && shown;
  const wasMounted = useRef(false);
  useEffect(() => {
    if (!mounted && wasMounted.current) onGone?.();
    wasMounted.current = mounted;
  }, [mounted, onGone]);

  useEffect(() => {
    if (!mounted || leaving) return;
    const leave = () => (waits ? setLeaving(true) : remove());
    if (open) {
      // Wait for Modal's onShow and the sheet's first onLayout so Android has presented the
      // dialog window and `travel` reflects the real height before the first animated frame.
      if (!ready) return;
      releaseVelocity.current = 0;
      if (reduced) {
        // With less motion asked for, the sheet appears in place instead of sliding.
        position.current = 0;
        progress.setValue(0);
        onSheetEvent?.("entered");
        return;
      }
      const animation = Animated.spring(progress, {
        toValue: 0,
        ...settledSpring(motion.duration.slow),
      });
      animation.start(({ finished }) => {
        if (finished) onSheetEvent?.("entered");
      });
      return () => animation.stop();
    }
    onSheetEvent?.("closing");
    const velocity = releaseVelocity.current;
    releaseVelocity.current = 0;
    if (reduced || !ready) {
      position.current = 1;
      progress.setValue(1);
      leave();
      return;
    }
    const animation = Animated.spring(progress, {
      toValue: 1,
      ...settledSpring(motion.duration.slow, velocity),
    });
    animation.start(({ finished }) => {
      if (finished) leave();
    });
    return () => animation.stop();
  }, [
    leaving,
    motion,
    mounted,
    open,
    progress,
    ready,
    reduced,
    releases,
    remove,
    waits,
    onSheetEvent,
  ]);

  const bottom = keyboard > 0 ? keyboard + space[2] : Math.max(insets.bottom, space[2]);
  // A tall sheet stops short of the status bar, with the margin it keeps from the other edges.
  const maxAvailableHeight = Math.max(0, windowHeight - insets.top - space[2] - bottom);
  const tallHeight = Math.min(windowHeight * TALL_SHARE, maxAvailableHeight);
  // How far the sheet moves from open to gone, which a drag divides to move `progress`.
  const travel = height + Math.max(insets.bottom, keyboard) + space[4];
  // The gesture's callbacks read what changes through a ref, so that a render that changes it
  // does not make the gesture again.
  const latestRef = useLatest({ travel, height, reduced, onClose, motion });
  // Whether the list in the sheet, if it has one, is scrolled away from its top (`useSheetList`).
  const [listScrolled, setListScrolled] = useState(false);
  const drag = useRef({
    from: 1,
    // The finger's travel when the sheet took the drag.
    startY: 0,
  });
  const follow = (y: number) => {
    const { from, startY } = drag.current;
    // Keep JS writes immediately available to another drag, without waiting for a native event.
    position.current = clamp(from + Math.max(0, y - startY) / latestRef.current.travel);
    progress.setValue(position.current);
  };
  // Recognized natively, beside the scroll view of a list in the sheet (`useSheetList`), so that
  // the two cannot both take a drag, nor leave it to the other too late.
  const pan = usePanGesture({
    // A drag down past the slop moves the sheet. A drag up, or across (a slider's), fails it,
    // which leaves the touch to the list or the control it started on.
    activeOffsetY: DRAG_SLOP,
    failOffsetY: -DRAG_SLOP,
    failOffsetX: [-DRAG_SLOP, DRAG_SLOP],
    // The sheet moves with React Native's Animated, from JavaScript, as its opening does.
    disableReanimated: true,
    onActivate: (event) => {
      progress.stopAnimation();
      drag.current.from = position.current;
      drag.current.startY = event.translationY;
      // The sheet may still be on its way in: the drag goes on from where it is.
      follow(event.translationY);
    },
    onUpdate: (event) => {
      follow(event.translationY);
    },
    onDeactivate: (event) => {
      const { travel, height, reduced, onClose, motion } = latestRef.current;
      // A quarter of the way down, or a quick flick, is a decision to close. The way is counted
      // from where the sheet took the drag: iOS counts the slop in the translation, Android not.
      const moved = event.translationY - drag.current.startY;
      if (!event.canceled && (moved > height / 4 || event.velocityY > FLICK)) {
        releaseVelocity.current = travel > 0 ? Math.max(0, event.velocityY) / travel : 0;
        setReleases((count) => count + 1);
        onClose();
      } else {
        settle(progress, position, reduced, motion);
      }
    },
  });

  if (!mounted) return null;
  const content = (
    <>
      <View style={styles.grip}>
        <View style={[styles.handle, { backgroundColor: colors.sheetHandle }]} />
      </View>
      <View style={[styles.content, tall && styles.fill]}>
        {title && (
          <Text variant="heading" heading>
            {title}
          </Text>
        )}
        {children}
      </View>
    </>
  );
  return (
    <Modal
      transparent
      visible={!leaving}
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}
      onDismiss={remove}
      onShow={() => {
        setShown(true);
        onSheetEvent?.("shown");
      }}
    >
      {/* A Modal is a window of its own on Android, where gestures are recognized only under a
          root view of their own. */}
      <GestureHandlerRootView style={styles.root}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: colors.scrim,
              opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            },
          ]}
        >
          <Pressable
            role="button"
            aria-label={closeLabel}
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <GestureDetector gesture={pan}>
          <Animated.View
            // React Native 0.88 turns `aria-modal` into VoiceOver's modal flag on a Pressable only,
            // not on a View, so the sheet keeps the older prop.
            accessibilityViewIsModal
            onAccessibilityEscape={onClose}
            onLayout={(event) => {
              const next = Math.round(event.nativeEvent.layout.height);
              if (next > 0) setMeasuredHeight((prev) => (prev === next ? prev : next));
            }}
            style={[
              styles.sheet,
              surface === "solid" && styles.solid,
              style,
              {
                bottom,
                ...(tall && { height: tallHeight }),
                ...(keyboard > 0 && !tall && { maxHeight: maxAvailableHeight }),
                ...(surface === "solid" && { backgroundColor: colors.sheetBackground }),
                transform: [
                  {
                    // Far enough to clear the margin below it as well.
                    translateY: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, travel],
                    }),
                  },
                ],
              },
            ]}
          >
            <SheetDrag value={{ pan, listScrolled, setListScrolled }}>
              {surface === "glass" ? (
                <GlassMaterial corners={radius.xl} sheet style={tall && styles.fill}>
                  {content}
                </GlassMaterial>
              ) : (
                content
              )}
            </SheetDrag>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** The sheet's drag, and where a list in the sheet says whether it is scrolled. */
const SheetDrag = createContext<{
  pan: PanGesture;
  listScrolled: boolean;
  setListScrolled: (scrolled: boolean) => void;
} | null>(null);

/** A two-dimensional control blocks the surrounding sheet pan for its own gesture. */
export function useSheetPan(): PanGesture | undefined {
  return useContext(SheetDrag)?.pan;
}

/** What a list in a sheet spreads on Gesture Handler's `ScrollView` or `FlatList`. */
export type SheetListProps = {
  requireToFail?: PanGesture;
  block?: PanGesture;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollEventThrottle: number;
};

/**
 * Joins a list that scrolls to the drag of the sheet it is in. Spread what it returns on a
 * `ScrollView` or a `FlatList` from `react-native-gesture-handler`: React Native's own scroll
 * views take a drag natively before the sheet can ask for it. While the list is at its top, a
 * drag down that starts on it moves the sheet, and its scroll view waits until the drag is plainly
 * not one; once it is scrolled, every drag that starts on it is its own, and the sheet still moves
 * with a drag on its handle or its title. A list that opens scrolled says so with
 * `startsScrolled`. A list with an `onScroll` of its own calls the one returned here from it.
 * Outside a sheet it changes nothing.
 */
export function useSheetList(startsScrolled = false): SheetListProps {
  const sheet = useContext(SheetDrag);
  const setListScrolled = sheet?.setListScrolled;
  useEffect(() => {
    setListScrolled?.(startsScrolled);
    // A sheet whose list is gone is dragged from anywhere again.
    return () => setListScrolled?.(false);
  }, [setListScrolled, startsScrolled]);
  return {
    // Which of the two waits for the other is decided before the finger lands, natively.
    ...(sheet && (sheet.listScrolled ? { block: sheet.pan } : { requireToFail: sheet.pan })),
    // Half a point of slack, for an offset that rounds just past zero at the top.
    onScroll: (event) => setListScrolled?.(event.nativeEvent.contentOffset.y > 0.5),
    // Only whether the list left its top matters, which one event a frame tells soon enough.
    scrollEventThrottle: 16,
  };
}

/** How much of the screen's height a TallSheet takes, as Compose's tall sheet does. */
const TALL_SHARE = 0.9;

/** How far a finger goes before the sheet decides whether it is being dragged, in points. */
const DRAG_SLOP = 8;
/** A release faster than this, in points per second, closes the sheet however far it went. */
const FLICK = 1000;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Puts a sheet a drag moved back in place. */
function settle(
  progress: Animated.Value,
  position: { current: number },
  reduced: boolean,
  motion: Theme["motion"],
) {
  if (reduced) {
    position.current = 0;
    progress.setValue(0);
    return;
  }
  Animated.spring(progress, {
    toValue: 0,
    ...settledSpring(motion.duration.fast),
  }).start();
}

const useStyles = themed(({ radius, shadow, space }) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
    sheet: {
      position: "absolute",
      left: space[2],
      right: space[2],
      borderRadius: radius.xl,
    },
    solid: {
      // The whole shadow in one object: react-native-web builds a box-shadow from each on its own.
      shadowColor: shadow.overlay.color,
      shadowOffset: { width: shadow.overlay.offsetX, height: shadow.overlay.offsetY },
      shadowRadius: shadow.overlay.blur,
      shadowOpacity: 1,
      elevation: 16,
    },
    // The handle shows where to grab; the whole sheet can be dragged.
    grip: {
      alignItems: "center",
      paddingTop: space[2],
      paddingBottom: space[3],
    },
    handle: {
      width: 36,
      height: 4,
      borderRadius: radius.full,
    },
    content: {
      gap: space[4],
      paddingHorizontal: space[4],
      paddingBottom: space[4],
    },
    fill: {
      flex: 1,
    },
  }),
);
