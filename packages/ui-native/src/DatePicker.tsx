import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import { useState } from "react";
import {
  AccessibilityInfo,
  I18nManager,
  Platform,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { BottomSheet } from "./BottomSheet.tsx";
import {
  cellSize,
  DateField,
  MonthGrid,
  MonthHeading,
  useCalendarNames,
  useCalendarOpen,
  useSheetWidth,
  WeekdayRow,
} from "./Calendar.tsx";
import {
  addMonths,
  hasMonthAfter,
  hasMonthBefore,
  type IsoDate,
  monthOf,
  openingDay,
} from "./calendarDays.ts";
import { CHOSEN, UNMARKED } from "./dateRange.ts";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import { themed, useControl } from "./theme.ts";

export type { IsoDate };

export type DatePickerProps = {
  /** Always visible, like a TextField's. It is also the title of the calendar's sheet. */
  label: string;
  /** The chosen day, as `YYYY-MM-DD`. Leave it out while none is chosen. */
  value?: IsoDate | undefined;
  /** Called with the day the person chooses. The calendar closes itself. */
  onChange: (value: IsoDate) => void;
  /** The first day that can be chosen. Days before it are shown and cannot be chosen. */
  min?: IsoDate | undefined;
  /** The last day that can be chosen. */
  max?: IsoDate | undefined;
  /**
   * Whether a day cannot be chosen, though it is between `min` and `max`: one that is booked, or
   * a day of the weekend. It is shown as the days outside them are.
   */
  isDateUnavailable?: ((day: IsoDate) => boolean) | undefined;
  /** Shown in the field while no day is chosen. */
  placeholder?: string;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the value changes. */
  error?: string | undefined;
  disabled?: boolean;
  /**
   * Shows a control in the field that takes the day away, while there is one. It calls
   * `onClear`; the field shows what the app then gives it.
   */
  clearable?: boolean;
  /** Called when the person takes the day away with the control of `clearable`. */
  onClear?: (() => void) | undefined;
  /**
   * Names the button that shows the month before, for a screen reader: `previousMonth` of
   * `Labels` unless set.
   */
  previousLabel?: string;
  /** Names the button that shows the month after: `nextMonth` of `Labels`. */
  nextLabel?: string;
  /** Starts with the calendar open, for a preview or a screenshot. */
  defaultOpen?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * A field for choosing one day. Closed, it looks like a Select, with the day in the locale's
 * medium form. Pressed, it opens a calendar of one month in a bottom sheet titled with the label,
 * on the chosen day, or on today while none is, held between `min` and `max`. Days outside them
 * are dimmed and cannot be chosen; today has a ring and the chosen day a filled circle.
 *
 * Pressing a day chooses it and closes the sheet; a tap outside, a drag down or Back closes it
 * without choosing. The names of the months and the days and the first day of the week are the
 * device locale's.
 */
export function DatePicker({
  label,
  value,
  onChange,
  min,
  max,
  isDateUnavailable,
  placeholder,
  description,
  error,
  disabled = false,
  clearable = false,
  onClear,
  previousLabel: givenPreviousLabel,
  nextLabel: givenNextLabel,
  defaultOpen = false,
  style,
}: DatePickerProps) {
  const styles = useStyles();
  const labels = useLabels();
  const previousLabel = givenPreviousLabel ?? labels.previousMonth;
  const nextLabel = givenNextLabel ?? labels.nextMonth;
  const names = useCalendarNames();
  const calendar = useCalendarOpen(defaultOpen, disabled);

  return (
    <View style={[styles.field, style]}>
      <DateField
        label={label}
        shown={value === undefined ? undefined : names.medium(value)}
        placeholder={placeholder}
        description={description}
        error={error}
        disabled={disabled}
        clearable={clearable}
        onClear={onClear}
        open={calendar.open}
        onOpen={calendar.show}
      />
      <BottomSheet open={calendar.open} onClose={calendar.hide} title={label}>
        <Month
          key={calendar.openings}
          value={value}
          min={min}
          max={max}
          isDateUnavailable={isDateUnavailable}
          today={calendar.today}
          previousLabel={previousLabel}
          nextLabel={nextLabel}
          onChoose={(day) => {
            onChange(day);
            calendar.hide();
          }}
        />
      </BottomSheet>
    </View>
  );
}

/** One month, between buttons that show the months before and after it. */
function Month({
  value,
  min,
  max,
  isDateUnavailable,
  today,
  previousLabel,
  nextLabel,
  onChoose,
}: {
  value: IsoDate | undefined;
  min: IsoDate | undefined;
  max: IsoDate | undefined;
  isDateUnavailable: DatePickerProps["isDateUnavailable"];
  today: IsoDate;
  previousLabel: string;
  nextLabel: string;
  onChoose: (day: IsoDate) => void;
}) {
  const styles = useStyles();
  const names = useCalendarNames();
  const [month, setMonth] = useState(() => monthOf(openingDay({ value, min, max }, today)));
  const [width, measure] = useSheetWidth();
  const cell = cellSize(width, useControl().calendarDay);
  const page = (count: number) => {
    const shown = addMonths(month, count);
    setMonth(shown);
    // VoiceOver has no live regions: it is told the month the button showed.
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(names.month(shown));
  };
  // The chevrons point the way the months run, which is mirrored right to left.
  const [back, on] = I18nManager.isRTL
    ? ([chevronRight, chevronLeft] as const)
    : ([chevronLeft, chevronRight] as const);

  return (
    <View style={styles.calendar} onLayout={(event) => measure(event.nativeEvent.layout.width)}>
      <View style={[styles.month, { width: cell * 7 }]}>
        {/* As the other clients lay it out: the month between the buttons that change it. */}
        <View style={styles.header}>
          <IconButton
            icon={back}
            label={previousLabel}
            variant="ghost"
            size="sm"
            disabled={!hasMonthBefore(month, min)}
            onPress={() => page(-1)}
          />
          <View style={styles.title}>
            <MonthHeading title={names.month(month)} live />
          </View>
          <IconButton
            icon={on}
            label={nextLabel}
            variant="ghost"
            size="sm"
            disabled={!hasMonthAfter(month, max)}
            onPress={() => page(1)}
          />
        </View>
        <View>
          <WeekdayRow initials={names.initials} cell={cell} />
          <MonthGrid
            month={month}
            cell={cell}
            names={names}
            today={today}
            min={min}
            max={max}
            marks={(day) => (day === value ? CHOSEN : UNMARKED)}
            choosable={isDateUnavailable && ((day) => !isDateUnavailable(day))}
            onPress={onChoose}
          />
        </View>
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
      alignItems: "center",
    },
    month: {
      gap: space[2],
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
    },
    title: {
      flex: 1,
    },
  }),
);
