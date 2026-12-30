import { useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { FlatList } from "react-native-gesture-handler";
import { TallSheet, useSheetList } from "./BottomSheet.tsx";
import { Button } from "./Button.tsx";
import {
  cellSize,
  DateField,
  gridHeight,
  headingHeight,
  MonthGrid,
  MonthHeading,
  useCalendarNames,
  useCalendarOpen,
  useSheetWidth,
  WeekdayRow,
} from "./Calendar.tsx";
import {
  addMonths,
  type IsoDate,
  type IsoMonth,
  monthOf,
  monthWeeks,
  openingDay,
} from "./calendarDays.ts";
import {
  type DateRange,
  dayMarks,
  formatRange,
  monthsBetween,
  type RangeDraft,
  rangeDayChoice,
  rangeDayName,
  rangeSummary,
  shownRange,
  unavailableDays,
} from "./dateRange.ts";
import { useLabels } from "./labels.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useControl, useTheme } from "./theme.ts";

export type { DateRange };

export type DateRangePickerProps = {
  /** Always visible, like a TextField's. It is also the title of the calendar's sheet. */
  label: string;
  /** The chosen range, both days as `YYYY-MM-DD`. Leave it out while none is chosen. */
  value?: DateRange | undefined;
  /** Called with the range once its end is chosen, never with a start alone. */
  onChange: (value: DateRange) => void;
  /** The first day that can be chosen. Days before it are shown and cannot be chosen. */
  min?: IsoDate | undefined;
  /** The last day that can be chosen. */
  max?: IsoDate | undefined;
  /**
   * Whether a day cannot be chosen, though it is between `min` and `max`: one that is booked, or
   * a day of the weekend. It is shown as the days outside them are, and no range
   * holds one: with a start chosen, the days after the next such day cannot be its end.
   */
  isDateUnavailable?: ((day: IsoDate) => boolean) | undefined;
  /**
   * The fewest days the end can be after the start, the nights of a stay: 1 for one night at
   * least. With 0, the default, the start can be the end too.
   */
  minLength?: number;
  /** The most days the end can be after the start. No limit unless it is given. */
  maxLength?: number | undefined;
  /** Shown in the field while nothing is chosen. */
  placeholder?: string;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the value changes. */
  error?: string | undefined;
  disabled?: boolean;
  /**
   * Shows a control in the field that takes the range away, while there is one. It calls
   * `onClear`; the field shows what the app then gives it.
   */
  clearable?: boolean;
  /** Called when the person takes the range away with the control of `clearable`. */
  onClear?: (() => void) | undefined;
  /**
   * Names the first day, over the months and for a screen reader: "Check-in". `start` of
   * `Labels` unless set.
   */
  startLabel?: string;
  /** Names the last day: "Check-out". `end` of `Labels` unless set. */
  endLabel?: string;
  /**
   * Taken so that a screen written for the other clients compiles, and not shown: the sheet's
   * months scroll, and have no buttons.
   */
  previousLabel?: string;
  /** Not shown, as `previousLabel` is not. */
  nextLabel?: string;
  /** Names the button at the bottom of the sheet that closes it: `done` of `Labels`. */
  doneLabel?: string;
  /** Starts with the calendar open, for a preview or a screenshot. */
  defaultOpen?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * A field for choosing a range of days, a start and an end, as for a stay or a trip. Closed, it
 * looks like a DatePicker and shows both days. Pressed, it opens a bottom sheet titled with the
 * label that takes most of the screen: the two ends named at the top, the months from `min` to
 * `max` scrolling down (a year before and two after without them), opened on the start's month
 * or on today's, and Done at the bottom.
 *
 * The first day pressed starts the range and the second ends it if the length allows, which calls
 * `onChange` once; the sheet stays, showing the range, so that it can be changed. A day before
 * the start starts again from there, a press over a whole range starts a new one, and the days
 * the length does not allow as the end cannot be pressed while it is chosen. Done, a drag down, a
 * tap outside or Back close the sheet and drop a start without an end.
 */
export function DateRangePicker({
  label,
  value,
  onChange,
  min,
  max,
  isDateUnavailable,
  minLength = 0,
  maxLength,
  placeholder,
  description,
  error,
  disabled = false,
  clearable = false,
  onClear,
  startLabel,
  endLabel,
  doneLabel,
  defaultOpen = false,
  style,
}: DateRangePickerProps) {
  const styles = useStyles();
  const labels = useLabels();
  const calendar = useCalendarOpen(defaultOpen, disabled);

  return (
    <View style={[styles.field, style]}>
      <DateField
        label={label}
        shown={value === undefined ? undefined : formatRange(value)}
        placeholder={placeholder}
        description={description}
        error={error}
        disabled={disabled}
        clearable={clearable}
        onClear={onClear}
        open={calendar.open}
        onOpen={calendar.show}
      />
      <TallSheet open={calendar.open} onClose={calendar.hide} title={label}>
        <RangeCalendar
          // Each opening starts again from the chosen range, without a start left over.
          key={calendar.openings}
          value={value}
          onChange={onChange}
          min={min}
          max={max}
          isDateUnavailable={isDateUnavailable}
          minLength={minLength}
          maxLength={maxLength}
          today={calendar.today}
          labels={{ start: startLabel ?? labels.start, end: endLabel ?? labels.end }}
        />
        <Button
          variant="primary"
          size="md"
          label={doneLabel ?? labels.done}
          fullWidth
          onPress={calendar.hide}
        />
      </TallSheet>
    </View>
  );
}

/**
 * The two ends, the weekday initials and the months under them. It holds what the calendar shows
 * chosen while it is open: a start alone until its end is pressed, the range given to it
 * otherwise.
 */
function RangeCalendar({
  value,
  onChange,
  min,
  max,
  isDateUnavailable,
  minLength,
  maxLength,
  today,
  labels,
}: {
  value: DateRange | undefined;
  onChange: (value: DateRange) => void;
  min: IsoDate | undefined;
  max: IsoDate | undefined;
  isDateUnavailable: DateRangePickerProps["isDateUnavailable"];
  minLength: number;
  maxLength: number | undefined;
  today: IsoDate;
  labels: { start: string; end: string };
}) {
  const styles = useStyles();
  const colors = useColors();
  const names = useCalendarNames();
  const { fontScale } = useWindowDimensions();
  const [draft, setDraft] = useState<RangeDraft | null>(null);
  const shown = shownRange(value, draft);
  const { space, typography } = useTheme();
  const day = useControl().calendarDay;
  const [width, measure] = useSheetWidth();
  const cell = cellSize(width, day);
  // Fixed as the sheet opens: the list does not move under the finger while a range is chosen.
  const [{ months, opening }] = useState(() => {
    const opening = monthOf(openingDay({ value: value?.start, min, max }, today));
    return { months: monthsBetween(min, max, opening), opening };
  });
  const [start, end] = rangeSummary(shown, labels, names.medium);
  const unavailable = unavailableDays(
    shown,
    max ?? `${addMonths(months.at(-1) ?? opening, 1)}-01`,
    isDateUnavailable,
  );

  const press = (day: IsoDate) => {
    const choice = rangeDayChoice(shown, day, minLength, maxLength, unavailable);
    if (choice === "none") return;
    const next: RangeDraft = choice === "start" ? [day] : [shown[0] ?? day, day];
    if (choice === "end") onChange({ start: next[0] ?? day, end: day });
    setDraft(choice === "start" ? next : null);
    // VoiceOver has no live regions: it is told the ends as they change.
    if (Platform.OS === "ios")
      AccessibilityInfo.announceForAccessibility(
        rangeSummary(next, labels, names.medium).join(", "),
      );
  };

  // Every month's height is known beforehand, so that the list can open on the start's month.
  const heading = headingHeight(fontScale, typography);
  // The space a month's section keeps above its heading, between it and the days, and below.
  const sectionSpace = space[2] + space[2] + space[4];
  const layouts = useMemo(() => {
    const layouts: { index: number; offset: number; length: number }[] = [];
    let offset = 0;
    for (const [index, month] of months.entries()) {
      const weeks = monthWeeks(month, names.firstDay).length;
      const length = sectionSpace + heading + gridHeight(weeks, day);
      layouts.push({ index, offset, length });
      offset += length;
    }
    return layouts;
  }, [day, heading, months, names.firstDay, sectionSpace]);
  const openingIndex = Math.max(0, months.indexOf(opening));
  // The list opens on the start's month: a drag down there scrolls back to earlier months, and
  // moves the sheet only once the list is at its top.
  const sheetList = useSheetList((layouts[openingIndex]?.offset ?? 0) > 0);

  return (
    <View style={styles.calendar} onLayout={(event) => measure(event.nativeEvent.layout.width)}>
      <View
        // One announcement for both ends, when either changes.
        accessible
        aria-live="polite"
        aria-label={`${start}, ${end}`}
        style={styles.summary}
      >
        <Text
          variant="footnote"
          tone="inherit"
          numberOfLines={1}
          style={[styles.start, { color: colors.datePickerWeekday }]}
        >
          {start}
        </Text>
        <Text
          variant="footnote"
          tone="inherit"
          numberOfLines={1}
          style={{ color: colors.datePickerWeekday }}
        >
          {end}
        </Text>
      </View>
      <View style={[styles.months, { width: cell * 7 }]}>
        <WeekdayRow initials={names.initials} cell={cell} />
        <FlatList<IsoMonth>
          data={months}
          keyExtractor={(month) => month}
          // The days drawn depend on what is chosen, which the months themselves do not show.
          extraData={shown.join()}
          // Guard against min > max producing an empty month list, where index 0 throws.
          {...(months.length > 0 ? { initialScrollIndex: openingIndex } : {})}
          getItemLayout={(_, index) => layouts[index] ?? { index, length: 0, offset: 0 }}
          initialNumToRender={2}
          windowSize={5}
          style={styles.list}
          {...sheetList}
          renderItem={({ item: month }) => (
            <View style={styles.section}>
              <MonthHeading title={names.month(month)} />
              <MonthGrid
                month={month}
                cell={cell}
                names={names}
                today={today}
                min={min}
                max={max}
                marks={(day) => dayMarks(day, shown, undefined, names.firstDay)}
                choosable={(day) =>
                  rangeDayChoice(shown, day, minLength, maxLength, unavailable) !== "none"
                }
                dayName={(marks, name) => rangeDayName(marks, name, labels.start, labels.end)}
                onPress={press}
              />
            </View>
          )}
        />
      </View>
    </View>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    field: {
      alignSelf: "stretch",
      gap: space[1],
    },
    calendar: {
      flex: 1,
      gap: space[2],
    },
    summary: {
      flexDirection: "row",
      gap: space[3],
    },
    start: {
      flex: 1,
    },
    months: {
      flex: 1,
      alignSelf: "center",
    },
    list: {
      flex: 1,
    },
    section: {
      gap: space[2],
      paddingTop: space[2],
      paddingBottom: space[4],
    },
  }),
);
