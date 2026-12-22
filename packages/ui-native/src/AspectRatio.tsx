import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { themed } from "./theme.ts";

export type AspectRatioRatio = "1:1" | "4:3" | "16:9" | "21:9" | "3:4";

const RATIO_VALUE: Record<AspectRatioRatio, number> = {
  "1:1": 1,
  "4:3": 4 / 3,
  "16:9": 16 / 9,
  "21:9": 21 / 9,
  "3:4": 3 / 4,
};

export type AspectRatioProps = {
  /** Width-to-height ratio. Defaults to `"16:9"`. */
  ratio?: AspectRatioRatio;
  /** Content clipped inside the fixed-ratio box. */
  children: ReactNode;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Constrains its child content to a fixed width-to-height ratio while filling the available
 * width.
 */
export function AspectRatio({ ratio: givenRatio, children, style }: AspectRatioProps) {
  const defaults = useDefaults("AspectRatio");
  const ratio = givenRatio ?? defaults.ratio ?? "16:9";
  const styles = useStyles();

  return <View style={[styles.root, { aspectRatio: RATIO_VALUE[ratio] }, style]}>{children}</View>;
}

const useStyles = themed(({ radius }) =>
  StyleSheet.create({
    root: {
      width: "100%",
      borderRadius: radius.md,
      overflow: "hidden",
    },
  }),
);
