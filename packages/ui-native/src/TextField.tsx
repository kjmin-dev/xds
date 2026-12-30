import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  type StyleProp,
  StyleSheet,
  TextInput,
  type TextInputProps,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import {
  type Colors,
  ContentColor,
  type Theme,
  themed,
  useColors,
  useControl,
  useTheme,
} from "./theme.ts";

/**
 * The outline of a field's box. While the field is in use or wrong the outline thickens as well
 * as changing color, so neither depends on color alone; `edge` is the padding inside it, which
 * shrinks by as much, so the content does not move. Select draws its box with it too.
 */
export function fieldOutline(
  { border, space }: Theme,
  colors: Colors,
  active: boolean,
  invalid: boolean,
): { width: number; color: string; edge: number } {
  const width = active || invalid ? border.width.thick : border.width.thin;
  const color = invalid
    ? colors.fieldBorderInvalid
    : active
      ? colors.fieldBorderFocus
      : colors.fieldBorder;
  return { width, color, edge: space[3] - (width - border.width.thin) };
}

/**
 * What a field says under itself: the error while there is one, the description otherwise, and
 * `counter` at the end edge. Select and RadioGroup put the same words under themselves.
 */
export function FieldMessage({
  error,
  description,
  counter,
}: {
  error?: string | undefined;
  description?: string | undefined;
  counter?: ReactNode;
}) {
  const styles = useStyles();
  const previousError = useRef(error);
  useEffect(() => {
    // Android reads the live region below by itself; iOS has to be told when a new error appears.
    if (error && error !== previousError.current && Platform.OS === "ios") {
      AccessibilityInfo.announceForAccessibility(error);
    }
    previousError.current = error;
  }, [error]);
  if (error === undefined && !description && !counter) return null;
  return (
    <View style={styles.below}>
      {error !== undefined ? (
        <View role="alert" aria-live="polite" style={styles.message}>
          <Text variant="detail" tone="danger">
            {error}
          </Text>
        </View>
      ) : description ? (
        <Text variant="detail" tone="secondary" style={styles.message}>
          {description}
        </Text>
      ) : null}
      {counter}
    </View>
  );
}

/**
 * A read-only input. `editable` off, or React Native's own `readOnly`, which is the same, takes
 * the focus and the selection too: this one stays on and has no keyboard. What a hardware
 * keyboard or a paste still puts in it is not told to the app, and React Native then puts back
 * the text the app gave.
 */
export const READ_ONLY = { showSoftInputOnFocus: false, caretHidden: true } as const;

export type TextFieldProps = {
  /** Always visible. A placeholder is not a label: it disappears as soon as the person types. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the value changes. */
  error?: string | undefined;
  placeholder?: string;
  disabled?: boolean;
  /**
   * The text can be selected and copied, and not changed. The field takes the focus, and no
   * on-screen keyboard comes up for it.
   */
  readOnly?: boolean;
  /**
   * Inside the box, before the text: an icon, a unit, a small button. Icons and text in it
   * take the placeholder's color unless they are given one.
   */
  leading?: ReactNode;
  /** Inside the box, after the text. Colored like `leading`. */
  trailing?: ReactNode;
  /** A text area: `rows` lines tall, scrolling when the text is longer. */
  multiline?: boolean;
  /** How many lines a `multiline` field shows. */
  rows?: number;
  /** The field takes no more characters than this, and shows how many are used. */
  maxLength?: number;
  /** Masks typed characters, as for a password. Ignored on a `multiline` field. */
  secure?: boolean;
  /** Called when the person presses the keyboard's return key. */
  onSubmit?: () => void;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
} & Pick<
  TextInputProps,
  | "autoCapitalize"
  | "autoComplete"
  | "autoFocus"
  | "keyboardType"
  | "returnKeyType"
  | "secureTextEntry"
  | "textContentType"
>;

/** A labelled text field: one line, or several with `multiline`. */
export function TextField({
  label,
  value,
  onChange,
  description,
  error,
  placeholder,
  disabled = false,
  readOnly = false,
  leading,
  trailing,
  multiline = false,
  rows = 3,
  maxLength,
  secure = false,
  onSubmit,
  style,
  secureTextEntry,
  ...input
}: TextFieldProps) {
  const styles = useStyles();
  const { space, typography } = useTheme();
  const control = useControl();
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const [focused, setFocused] = useState(false);
  const invalid = error !== undefined;
  const {
    width: outline,
    color: outlineColor,
    edge,
  } = fieldOutline(useTheme(), colors, focused, invalid);
  // The room inside the outline of a one-line field. A slot is that tall whatever it holds, so
  // the box keeps its height.
  const inner = control.controlMd - 2 * outline;
  // What a one-line field leaves above and below its line, so the first line of a text area
  // sits where the only line of a field does.
  const lead = (inner - typography.body.lineHeight) / 2;
  // Lines grow with the system's text size, and a text area with them.
  const line = typography.body.lineHeight * fontScale;
  // In a text area a slot is as tall as the first line and its share of the padding, which
  // centers it on that line.
  const slot = multiline ? line + 2 * lead : inner;

  return (
    <View style={[styles.field, style]}>
      <Text variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </Text>
      <View
        style={[
          styles.box,
          multiline && styles.top,
          {
            borderWidth: outline,
            borderColor: outlineColor,
            backgroundColor: disabled ? colors.backgroundDisabled : colors.fieldBackground,
            // Where there is no slot the padding is the input's own, so a touch there still
            // lands on the input.
            paddingStart: leading ? edge : 0,
            paddingEnd: trailing ? edge : 0,
          },
        ]}
      >
        {leading && (
          <ContentColor value={colors.fieldPlaceholder}>
            <View style={[styles.slot, { height: slot }]}>{leading}</View>
          </ContentColor>
        )}
        <TextInput
          {...input}
          aria-label={label}
          // React Native has no ARIA prop for a hint.
          accessibilityHint={error ?? description}
          aria-invalid={invalid}
          editable={!disabled}
          {...(readOnly ? READ_ONLY : {})}
          multiline={multiline}
          secureTextEntry={!multiline && (secure || Boolean(secureTextEntry))}
          {...(maxLength === undefined ? {} : { maxLength })}
          value={value}
          {...(readOnly ? {} : { onChangeText: onChange })}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...(onSubmit ? { onSubmitEditing: onSubmit } : {})}
          placeholder={placeholder}
          placeholderTextColor={colors.fieldPlaceholder}
          style={[
            styles.input,
            {
              paddingStart: leading ? space[2] : edge,
              paddingEnd: trailing ? space[2] : edge,
              color: disabled ? colors.textDisabled : colors.fieldText,
            },
            multiline
              ? [
                  styles.area,
                  {
                    height: rows * line + 2 * lead,
                    paddingTop: lead,
                    paddingBottom: lead,
                  },
                ]
              : { minHeight: inner },
          ]}
        />
        {trailing && (
          <ContentColor value={colors.fieldPlaceholder}>
            <View style={[styles.slot, { height: slot }]}>{trailing}</View>
          </ContentColor>
        )}
      </View>
      <FieldMessage
        error={error}
        description={description}
        counter={
          maxLength !== undefined && (
            <Text variant="footnote" tone="secondary" style={styles.counter}>
              {value.length}/{maxLength}
            </Text>
          )
        }
      />
    </View>
  );
}

const useStyles = themed(({ radius, space, typography }) =>
  StyleSheet.create({
    field: {
      alignSelf: "stretch",
      gap: space[1],
    },
    box: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: radius.md,
    },
    // In a text area the slots stay with the first line.
    top: {
      alignItems: "flex-start",
    },
    slot: {
      justifyContent: "center",
    },
    input: {
      flex: 1,
      // No line height: iOS centers single-line input text on its own, and a line height
      // pushes it off center.
      fontSize: typography.body.fontSize,
      fontFamily: typography.body.fontFamily,
    },
    area: {
      lineHeight: typography.body.lineHeight,
      // Android centers the text of a tall input unless told otherwise.
      textAlignVertical: "top",
    },
    below: {
      flexDirection: "row",
      // The counter is set smaller than the message beside it; they share a baseline.
      alignItems: "baseline",
      gap: space[3],
    },
    message: {
      flex: 1,
    },
    counter: {
      // Stays at the end edge when there is no message to push it there.
      marginStart: "auto",
      // Digits of one width, so the counter does not shift as it counts.
      fontVariant: ["tabular-nums"],
    },
  }),
);
