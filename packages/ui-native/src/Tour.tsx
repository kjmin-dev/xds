import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  type HostInstance,
  I18nManager,
  Modal,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Button } from "./Button.tsx";
import { useLabels } from "./labels.ts";
import { scrollerOf, useReducedMotion } from "./motion.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";
import {
  type Box,
  focusesCard,
  litBox,
  placeCard,
  sameBox,
  scrimPath,
  scrollToShow,
} from "./tourPlace.ts";
import { tourTargets } from "./TourTarget.tsx";
import { useWindow } from "./windows.ts";

export type TourStep = {
  id: string;
  title: string;
  description: string;
  /** The name of the TourTarget the step points at. Without one its card is in the middle. */
  target?: string;
};

export type TourProps = {
  /** Whether the guided tour overlay is open. */
  open: boolean;
  /** Ordered walkthrough steps. */
  steps: readonly TourStep[];
  /** Zero-based active step index. */
  currentStep?: number;
  /** Label for the skip button. Falls back to `Labels.skip`. */
  skipLabel?: string;
  /** Label for the previous-step button. Falls back to `Labels.back`. */
  previousLabel?: string;
  /** Label for the next-step button. Falls back to `Labels.next`. */
  nextLabel?: string;
  /** Label for the final completion button. Falls back to `Labels.finish`. */
  finishLabel?: string;
  /** Called when navigating between steps. */
  onStepChange?: (step: number) => void;
  /** Called when the tour is opened or dismissed. */
  onOpenChange?: (open: boolean) => void;
  /** Called when the user finishes the final step. */
  onComplete?: () => void;
  /** Put on the tour card surface, after its own style. */
  style?: StyleProp<ViewStyle>;
};

function clampStep(step: number | undefined, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(Math.trunc(step ?? 0), total - 1));
}

/** Scrolls every scroll view around a target so that it comes into sight, the closest first. */
function reveal(target: HostInstance, animated: boolean) {
  const { x, y, width, height } = target.getBoundingClientRect();
  // How far the scrolls so far move the target, which the next one out has to count with.
  let movedX = 0;
  let movedY = 0;
  for (let view = scrollerOf(target); view; view = scrollerOf(view)) {
    const room = view.getBoundingClientRect();
    const reach = (to: number, content: number, size: number) =>
      Math.max(0, Math.min(to, content - size));
    const toX = reach(
      view.scrollLeft + scrollToShow(x - movedX - room.x, width, room.width),
      view.scrollWidth,
      room.width,
    );
    const toY = reach(
      view.scrollTop + scrollToShow(y - movedY - room.y, height, room.height),
      view.scrollHeight,
      room.height,
    );
    if (toX === view.scrollLeft && toY === view.scrollTop) continue;
    movedX += toX - view.scrollLeft;
    movedY += toY - view.scrollTop;
    view.scrollTo({ x: toX, y: toY, animated });
  }
}

/**
 * Walks a person through the parts of a screen. The part a step points at, named by a
 * `TourTarget`, is scrolled into sight and stays lit while the rest is dimmed, with a card beside
 * it. The back button skips the tour. A press beside the card does nothing, so that a stray one does
 * not end it.
 */
export function Tour(props: TourProps) {
  const { open, steps, currentStep } = props;
  const index = clampStep(currentStep, steps.length);
  const step = steps[index];
  const window = useWindow(open && step !== undefined);
  if (!window.drawn || !step) return null;
  return <OpenTour {...props} index={index} step={step} modal={window.modal} />;
}

function OpenTour({
  steps,
  index,
  step,
  skipLabel,
  previousLabel,
  nextLabel,
  finishLabel,
  onStepChange,
  onOpenChange,
  onComplete,
  style,
  modal,
}: TourProps & {
  index: number;
  step: TourStep;
  modal: ReturnType<typeof useWindow>["modal"];
}) {
  const styles = useStyles();
  const colors = useColors();
  const { border, radius, space } = useTheme();
  const labels = useLabels();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const rtl = I18nManager.isRTL;
  const screenRef = useRef<HostInstance>(null);
  const titleRef = useRef<HostInstance>(null);
  const [screen, setScreen] = useState<{ width: number; height: number }>();
  const [card, setCard] = useState<{ width: number; height: number }>();
  // Where the target is, and for which step that was found.
  const [found, setFound] = useState<{ step: string; box: Box | undefined }>();

  const { target } = step;
  useEffect(() => {
    const node = tourTargets.find(target);
    if (node) reveal(node, !reduced);
  }, [target, reduced]);

  useEffect(() => {
    // The page may scroll, turn or lay itself out again under the tour, and nothing tells. Each
    // frame asks, which reads no more than a layout that is already known, and draws only when
    // the target moved.
    let frame = 0;
    const look = () => {
      const node = tourTargets.find(target);
      const at = node?.getBoundingClientRect();
      const origin = screenRef.current?.getBoundingClientRect();
      const box =
        at && origin && at.width > 0 && at.height > 0
          ? { x: at.x - origin.x, y: at.y - origin.y, width: at.width, height: at.height }
          : undefined;
      setFound((last) =>
        last?.step === step.id && sameBox(last.box, box) ? last : { step: step.id, box },
      );
      frame = requestAnimationFrame(look);
    };
    look();
    return () => cancelAnimationFrame(frame);
  }, [target, step.id]);

  const lit = found?.step === step.id && found.box ? litBox(found.box, space[1]) : undefined;
  const placed = screen !== undefined && card !== undefined && found?.step === step.id;
  const margin = space[4];
  const place = placed
    ? placeCard(
        card,
        {
          x: insets.left + margin,
          y: insets.top + margin,
          width: screen.width - insets.left - insets.right - 2 * margin,
          height: screen.height - insets.top - insets.bottom - 2 * margin,
        },
        lit,
        space[2],
      )
    : undefined;

  // The screen reader reads each step's card as the step comes. Closing the tour's window gives
  // it back to the screen under it.
  const told = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!focusesCard(told.current, step.id, placed) || !titleRef.current) return;
    told.current = step.id;
    AccessibilityInfo.sendAccessibilityEvent(titleRef.current, "focus");
  }, [step.id, placed]);

  const last = index >= steps.length - 1;
  const skip = () => onOpenChange?.(false);
  const progress = labels.stepProgress
    .replace("{index}", String(index + 1))
    .replace("{length}", String(steps.length));

  return (
    <Modal
      {...modal}
      transparent
      statusBarTranslucent
      animationType={reduced ? "none" : "fade"}
      onRequestClose={skip}
    >
      <View
        ref={screenRef}
        collapsable={false}
        onLayout={({ nativeEvent: { layout } }) =>
          setScreen({ width: layout.width, height: layout.height })
        }
        style={styles.screen}
      >
        <View accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill}>
          {screen && (
            <Svg width={screen.width} height={screen.height}>
              <Path d={scrimPath(screen, lit, radius.md)} fill={colors.scrim} fillRule="evenodd" />
              {lit && (
                <Path
                  // The lit part's own outline: the path without the screen around it.
                  d={scrimPath({ width: 0, height: 0 }, lit, radius.md)}
                  fill="none"
                  stroke={colors.tourBorder}
                  strokeWidth={border.width.thick}
                />
              )}
            </Svg>
          )}
        </View>
        <View
          role="dialog"
          aria-modal
          accessibilityViewIsModal
          accessibilityLabel={step.title}
          onAccessibilityEscape={skip}
          onLayout={({ nativeEvent: { layout } }) =>
            setCard({ width: layout.width, height: layout.height })
          }
          style={[
            styles.card,
            {
              direction: rtl ? "rtl" : "ltr",
              backgroundColor: colors.tourBackground,
              borderColor: colors.tourBorder,
              maxWidth: Math.min(CARD_WIDTH, (screen?.width ?? CARD_WIDTH) - 2 * margin),
            },
            style,
            // Not drawn in one place and then another before it is known where it goes.
            place ? { left: place.x, top: place.y } : styles.unplaced,
          ]}
        >
          <View style={styles.header}>
            <View
              ref={titleRef}
              accessible
              accessibilityRole="header"
              accessibilityLabel={`${step.title}. ${progress}`}
              style={styles.title}
            >
              <Text variant="title" tone="inherit" style={{ color: colors.tourText }}>
                {step.title}
              </Text>
            </View>
            {/* Read with the title. */}
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Text variant="detail" tone="secondary">
                {index + 1} / {steps.length}
              </Text>
            </View>
          </View>
          <Text variant="body" tone="inherit" style={{ color: colors.tourText }}>
            {step.description}
          </Text>
          <View style={styles.footer}>
            <Button variant="ghost" size="sm" label={skipLabel ?? labels.skip} onPress={skip} />
            <View style={styles.nav}>
              {index > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  label={previousLabel ?? labels.back}
                  onPress={() => onStepChange?.(index - 1)}
                />
              )}
              <Button
                variant="primary"
                size="sm"
                label={last ? (finishLabel ?? labels.finish) : (nextLabel ?? labels.next)}
                onPress={() => {
                  if (!last) {
                    onStepChange?.(index + 1);
                    return;
                  }
                  onComplete?.();
                  onOpenChange?.(false);
                }}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** The most a card is wide, which keeps its lines short enough to read on a tablet. */
const CARD_WIDTH = 360;

const useStyles = themed(({ border, radius, shadow, space }) =>
  StyleSheet.create({
    // A target is measured from the left in either direction; the card takes the reading
    // direction back for what it holds.
    screen: {
      flex: 1,
      direction: "ltr",
    },
    card: {
      position: "absolute",
      borderWidth: border.width.thin,
      borderRadius: radius.lg,
      padding: space[5],
      gap: space[3],
      shadowColor: shadow.overlay.color,
      shadowOffset: { width: shadow.overlay.offsetX, height: shadow.overlay.offsetY },
      shadowRadius: shadow.overlay.blur,
      shadowOpacity: 1,
      elevation: 12,
    },
    unplaced: {
      left: 0,
      top: 0,
      opacity: 0,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
    },
    title: {
      flex: 1,
    },
    footer: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
      paddingTop: space[2],
    },
    nav: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
  }),
);
