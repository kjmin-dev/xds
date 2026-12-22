import type { ReactNode } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { useTheme } from "./theme.ts";

export type StackLayout = "vertical" | "horizontal";
export type StackGap = "none" | "xs" | "sm" | "md" | "lg" | "xl";
export type StackAlign = "start" | "center" | "end" | "stretch";
export type StackJustify = "start" | "center" | "end" | "between";

export type StackProps = {
  /** Primary axis: `"vertical"` (default) or `"horizontal"`. */
  layout?: StackLayout;
  /** Tokenized gap between children. Defaults to `"md"`. */
  gap?: StackGap;
  /** Cross-axis alignment. Defaults to `"stretch"`. */
  align?: StackAlign;
  /** Main-axis distribution. Defaults to `"start"`. */
  justify?: StackJustify;
  /** Whether children wrap onto additional lines. */
  wrap?: boolean;
  /** Stack items. */
  children: ReactNode;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

const ALIGN_ITEMS: Record<StackAlign, ViewStyle["alignItems"]> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  stretch: "stretch",
};

const JUSTIFY_CONTENT: Record<StackJustify, ViewStyle["justifyContent"]> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  between: "space-between",
};

/**
 * Flex layout primitive arranging children along a vertical or horizontal axis with tokenized
 * spacing.
 */
export function Stack({
  layout: givenLayout,
  gap = "md",
  align = "stretch",
  justify = "start",
  wrap = false,
  children,
  style,
}: StackProps) {
  const defaults = useDefaults("Stack");
  const layout = givenLayout ?? defaults.layout ?? "vertical";
  const { space } = useTheme();

  const gapValue =
    gap === "none"
      ? 0
      : gap === "xs"
        ? space[1]
        : gap === "sm"
          ? space[2]
          : gap === "md"
            ? space[3]
            : gap === "lg"
              ? space[4]
              : space[6];

  return (
    <View
      style={[
        {
          flexDirection: layout === "horizontal" ? "row" : "column",
          gap: gapValue,
          alignItems: ALIGN_ITEMS[align],
          justifyContent: JUSTIFY_CONTENT[justify],
          flexWrap: wrap ? "wrap" : "nowrap",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
