import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import { memo } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Icon, type IconGlyph } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { clampPage, paginationEntries } from "./paginationPages.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type PaginationProps = {
  /** How many pages there are. */
  count: number;
  /** The page shown, from 1. */
  value: number;
  /** Called with the page to show. */
  onChange: (value: number) => void;
  /** Names the pagination for a screen reader: `pagination` from the closest `Labels`. */
  label?: string;
  /** Names the step back a page: `previousPage` from the closest `Labels` by default. */
  previousLabel?: string;
  /** Names the step on a page: `nextPage` from the closest `Labels` by default. */
  nextLabel?: string;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Moves through a list split into pages: a step back, the first and the last pages, the page
 * shown with an ellipsis for those left out, and a step on. The page shown is outlined as well
 * as tinted, so it does not depend on color. Five pages at most, so the row fits a phone.
 */
export function Pagination({
  count,
  value,
  onChange,
  label,
  previousLabel,
  nextLabel,
  style,
}: PaginationProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const page = clampPage(value, count);
  const last = Math.max(1, Math.floor(count));
  // One function for every page, which takes the page's own number: see PageButton.
  const go = (next: number) => {
    if (next !== page && next >= 1 && next <= last) onChange(next);
  };
  return (
    <View role="navigation" aria-label={label ?? labels.pagination} style={[styles.row, style]}>
      <Step
        icon={chevronLeft}
        label={previousLabel ?? labels.previousPage}
        disabled={page <= 1}
        target={page - 1}
        onPress={go}
      />
      {paginationEntries(page, count).map((entry, index) =>
        entry === "gap" ? (
          // A gap is known by where it is; a page by its number.
          <View key={`gap-${index}`} style={styles.cell} aria-hidden>
            <Text variant="label" style={[styles.number, { color: colors.paginationGap }]}>
              …
            </Text>
          </View>
        ) : (
          <PageButton key={entry} page={entry} current={entry === page} onPress={go} />
        ),
      )}
      <Step
        icon={chevronRight}
        label={nextLabel ?? labels.nextPage}
        disabled={page >= last}
        target={page + 1}
        onPress={go}
      />
    </View>
  );
}

type PageButtonProps = { page: number; current: boolean; onPress: (page: number) => void };

/** A page: drawn again only when it becomes, or stops being, the page shown. */
const PageButton = memo(({ page, current, onPress }: PageButtonProps) => {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-selected={current}
      onPress={() => onPress(page)}
      style={({ pressed }) => [
        styles.cell,
        styles.pressable,
        current
          ? {
              backgroundColor: colors.paginationBackgroundCurrent,
              borderColor: colors.paginationBorderCurrent,
            }
          : pressed && { backgroundColor: colors.paginationBackgroundPressed },
      ]}
    >
      <Text
        variant="label"
        style={[
          styles.number,
          { color: current ? colors.paginationTextCurrent : colors.paginationText },
        ]}
      >
        {page}
      </Text>
    </Pressable>
  );
});

type StepProps = {
  icon: IconGlyph;
  label: string;
  disabled: boolean;
  target: number;
  onPress: (page: number) => void;
};

/**
 * The step back or on. One with no page to go to is reported unavailable and ignores presses,
 * but stays where it is, so the row does not shift at either end.
 */
function Step({ icon, label, disabled, target, onPress }: StepProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-disabled={disabled}
      onPress={disabled ? undefined : () => onPress(target)}
      style={({ pressed }) => [
        styles.cell,
        styles.pressable,
        pressed && !disabled && { backgroundColor: colors.paginationBackgroundPressed },
      ]}
    >
      <Icon
        icon={icon}
        size="sm"
        color={disabled ? colors.paginationTextDisabled : colors.paginationText}
        directional
      />
    </Pressable>
  );
}

const useStyles = themed(({ border, radius, space, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: space[1] },
    cell: {
      minWidth: control.controlSm,
      height: control.controlSm,
      alignItems: "center",
      justifyContent: "center",
    },
    pressable: {
      paddingHorizontal: space[2] - border.width.thin,
      // Present on every page, and transparent until it is the one shown, so it never resizes.
      borderWidth: border.width.thin,
      borderColor: "transparent",
      borderRadius: radius.md,
    },
    number: { fontVariant: ["tabular-nums"] },
  });
});
