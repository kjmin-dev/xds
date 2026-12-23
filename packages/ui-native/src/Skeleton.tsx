import {
  Animated,
  type DimensionValue,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { useDefaults } from "./defaults.ts";
import { usePulse } from "./motion.ts";
import { themed, useColors, useControl, useTheme } from "./theme.ts";

export type SkeletonProps = {
  /** Points or a percentage. A line of text is as wide as its container without it. */
  width?: DimensionValue;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
} & (
  | {
      /**
       * `text` is one line of body text, `circle` an avatar: as wide as it is tall, the size of
       * a medium avatar unless `width` or `height` says otherwise.
       */
      shape?: "text" | "circle";
      height?: DimensionValue;
    }
  | {
      /** A block: a picture, a card. It has no size of its own, so it needs a height. */
      shape: "rect";
      height: DimensionValue;
    }
);

/**
 * Holds the place of content that is loading. It is hidden from screen readers: the screen
 * that shows skeletons says that it is loading.
 */
export function Skeleton({ shape: givenShape, width, height, style }: SkeletonProps) {
  const defaults = useDefaults("Skeleton");
  const shape = givenShape ?? defaults.shape ?? "text";

  const styles = useStyles();
  const { radius, typography } = useTheme();
  const control = useControl();
  const colors = useColors();
  // How much of the highlight shows over the fill: 0 none, 1 all of it.
  const pulse = usePulse();

  const box =
    shape === "circle"
      ? // One length and a ratio, so a circle given a percentage is still round.
        width !== undefined
        ? { width, aspectRatio: 1, borderRadius: radius.full }
        : { height: height ?? control.avatarMd, aspectRatio: 1, borderRadius: radius.full }
      : shape === "rect"
        ? { width: width ?? "100%", height, borderRadius: radius.md }
        : {
            width: width ?? "100%",
            height: height ?? typography.body.fontSize,
            borderRadius: radius.sm,
          };

  return (
    <View
      accessible={false}
      aria-hidden
      style={[[styles.skeleton, box, { backgroundColor: colors.skeletonBackground }], style]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.skeletonHighlight, opacity: pulse },
        ]}
      />
    </View>
  );
}

const useStyles = themed((_theme) =>
  StyleSheet.create({
    // Clips the highlight to the shape's corners.
    skeleton: {
      overflow: "hidden",
    },
  }),
);
