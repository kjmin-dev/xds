import { space } from "@acme/tokens";
import { useState } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { DatePicker } from "./DatePicker.tsx";
import {
  clockLocale,
  dateTimeParts,
  dayOf,
  timeLimits,
  withDay,
  withTime,
} from "./dateTimeValue.ts";
import { nameLabel } from "./labels-core.ts";
import { useLabels } from "./labels.ts";
import { PartText as Text } from "./Text.tsx";
import { FieldHint } from "./theme.ts";
import { TimePicker } from "./TimePicker.tsx";

export type DateTimePickerSize = "sm" | "md";

export type DateTimePickerProps = {
  label: string;
  /** The chosen moment, local, as `YYYY-MM-DDTHH:mm`. */
  value?: string;
  defaultValue?: string;
  /** The first moment that can be chosen, in the form of `value`. */
  min?: string;
  /** The last moment that can be chosen. */
  max?: string;
  /** Minutes from one time offered to the next. 30 unless set. */
  step?: number;
  /** Shows the times on a 24-hour clock, and not on the one of the device's locale. */
  use24Hour?: boolean;
  placeholder?: string;
  description?: string;
  error?: string;
  disabled?: boolean;
  size?: DateTimePickerSize;
  onValueChange?: (value: string) => void;
  style?: StyleProp<ViewStyle>;
};

const styles = StyleSheet.create({
  root: {
    gap: space[1],
  },
  row: {
    flexDirection: "row",
    gap: space[2],
  },
  slot: {
    flex: 1,
  },
});

/**
 * A day and a time of that day, chosen in fields beside each other. On the first and the last
 * day the times end where `min` and `max` do, and what is reported is never outside them. A day
 * chosen first takes nine o'clock, and a time chosen first is today's.
 */
export function DateTimePicker(props: DateTimePickerProps) {
  const labels = useLabels();
  const {
    label,
    defaultValue = "",
    min,
    max,
    step = 30,
    use24Hour,
    placeholder,
    description,
    error,
    disabled = false,
    onValueChange,
    style,
  } = props;
  const controlled = props.value !== undefined;
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const current = controlled ? (props.value ?? "") : uncontrolled;
  const { day, time } = dateTimeParts(current);
  const range = { min, max };
  const times = timeLimits(day, range);

  const update = (next: string) => {
    if (!controlled) setUncontrolled(next);
    onValueChange?.(next);
  };

  return (
    <View style={[styles.root, style]}>
      <Text variant="label">{label}</Text>
      <FieldHint value={error ?? description}>
        <View style={styles.row}>
          <View style={styles.slot}>
            <DatePicker
              label={nameLabel(labels.dateField, label)}
              value={day}
              min={dateTimeParts(min).day}
              max={dateTimeParts(max).day}
              placeholder={placeholder}
              disabled={disabled}
              onChange={(next) => update(withDay(current, next, range))}
            />
          </View>
          <View style={styles.slot}>
            <TimePicker
              label={nameLabel(labels.timeField, label)}
              value={time}
              min={times.min}
              max={times.max}
              step={step}
              locale={clockLocale(use24Hour)}
              disabled={disabled}
              onChange={(next) => update(withTime(current, next, dayOf(new Date()), range))}
            />
          </View>
        </View>
      </FieldHint>
      {description && !error ? (
        <Text variant="detail" tone="secondary">
          {description}
        </Text>
      ) : null}
      {error ? (
        <Text variant="detail" tone="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
