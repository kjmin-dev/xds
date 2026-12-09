import { space } from "@acme/tokens";
import { useState } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { DatePicker, type IsoDate } from "./DatePicker.tsx";
import { useDefaults } from "./defaults.ts";
import { PartText as Text } from "./Text.tsx";
import { type IsoTime, TimePicker } from "./TimePicker.tsx";

export type DateTimePickerSize = "sm" | "md";

export type DateTimePickerProps = {
  label: string;
  value?: string;
  defaultValue?: string;
  min?: string;
  max?: string;
  step?: number;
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

function parseDateTime(value: string | undefined): { date: string; time: string } {
  if (!value) return { date: "", time: "" };
  const [rawDate = "", rawTime = ""] = value.split("T");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : "";
  const timeMatch = /^(\d{2}:\d{2})/.exec(rawTime);
  return { date, time: timeMatch?.[1] ?? "" };
}

export function DateTimePicker(props: DateTimePickerProps) {
  const defaults = useDefaults("DateTimePicker");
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
  const size = props.size ?? defaults.size ?? "md";
  const controlled = props.value !== undefined;
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const current = controlled ? (props.value ?? "") : uncontrolled;
  const parts = parseDateTime(current);
  const minParts = parseDateTime(min);
  const maxParts = parseDateTime(max);

  const update = (nextDate: string, nextTime: string) => {
    const next = nextDate ? `${nextDate}T${nextTime || "00:00"}` : "";
    if (!controlled) setUncontrolled(next);
    onValueChange?.(next);
  };

  return (
    <View style={[styles.root, style]} accessibilityLabel={`${label} (${size})`}>
      <Text variant="label">{label}</Text>
      <View style={styles.row}>
        <View style={styles.slot}>
          <DatePicker
            label={`${label} date`}
            value={(parts.date || undefined) as IsoDate | undefined}
            min={(minParts.date || undefined) as IsoDate | undefined}
            max={(maxParts.date || undefined) as IsoDate | undefined}
            placeholder={placeholder}
            disabled={disabled}
            onChange={(date) => update(date, parts.time || "09:00")}
          />
        </View>
        <View style={styles.slot}>
          <TimePicker
            label={`${label} time`}
            value={(parts.time || undefined) as IsoTime | undefined}
            min={(minParts.time || undefined) as IsoTime | undefined}
            max={(maxParts.time || undefined) as IsoTime | undefined}
            step={step}
            locale={use24Hour ? "en-GB" : undefined}
            disabled={disabled}
            onChange={(time) => update(parts.date || "2026-01-01", time)}
          />
        </View>
      </View>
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
