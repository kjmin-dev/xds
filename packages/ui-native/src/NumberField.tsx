import { useRef, useState } from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import { EntryField } from "./entry-field.tsx";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import { parseNumberField, stepNumberField } from "./number-field-state.ts";

export type NumberFieldProps = {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  onCommit?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  locale?: string;
  description?: string;
  error?: string;
  disabled?: boolean;
  incrementLabel?: string;
  decrementLabel?: string;
  style?: StyleProp<ViewStyle>;
};
export function NumberField({
  label,
  value,
  onChange,
  onCommit,
  min = -Number.MAX_VALUE,
  max = Number.MAX_VALUE,
  step = 1,
  locale = "en-US",
  description,
  error,
  disabled,
  incrementLabel,
  decrementLabel,
  style,
}: NumberFieldProps) {
  if (
    !Number.isFinite(step) ||
    step <= 0 ||
    !Number.isFinite(min) ||
    !Number.isFinite(max) ||
    (value !== null && !Number.isFinite(value)) ||
    min > max
  )
    throw new RangeError("Invalid NumberField range or step");
  const format = (next: number | null) =>
    next === null
      ? ""
      : new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 15 }).format(
          next,
        );
  const [draft, setDraft] = useState({ source: value, locale, text: format(value) });
  if (!Object.is(draft.source, value) || draft.locale !== locale)
    setDraft({ source: value, locale, text: format(value) });
  const labels = useLabels();
  const committedRef = useRef(value);
  const notifyCommit = (next: number | null) => {
    if (Object.is(committedRef.current, next)) return;
    committedRef.current = next;
    onCommit?.(next);
  };
  const commit = () => {
    const parsed = parseNumberField(draft.text, locale);
    const current = parsed === undefined ? value : parsed;
    const next = current === null ? null : Math.max(min, Math.min(max, current));
    setDraft({ source: next, locale, text: format(next) });
    if (!Object.is(next, value)) onChange(next);
    notifyCommit(next);
  };
  const move = (direction: number) => {
    const next = stepNumberField(value, direction, step, min, max);
    setDraft({ source: next, locale, text: format(next) });
    if (!Object.is(next, value)) onChange(next);
    notifyCommit(next);
  };
  return (
    <EntryField
      label={label}
      value={draft.text}
      description={description}
      error={error}
      disabled={disabled}
      style={style}
      keyboardType={min < 0 ? "numbers-and-punctuation" : "decimal-pad"}
      autoCorrect={false}
      onChangeText={(text) => {
        const next = parseNumberField(text, locale);
        setDraft({ source: next === undefined ? value : next, locale, text });
        if (next !== undefined && !Object.is(next, value)) onChange(next);
      }}
      onBlur={commit}
      onSubmitEditing={commit}
      leading={
        <IconButton
          icon="minus"
          label={decrementLabel ?? labels.decrement}
          variant="ghost"
          size="md"
          disabled={disabled || (value !== null && value <= min)}
          onPress={() => move(-1)}
        />
      }
      trailing={
        <IconButton
          icon="plus"
          label={incrementLabel ?? labels.increment}
          variant="ghost"
          size="md"
          disabled={disabled || (value !== null && value >= max)}
          onPress={() => move(1)}
        />
      }
    />
  );
}
