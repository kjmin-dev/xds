import { clock } from "@acme/tokens/icons";
import { useCallback, useContext, useMemo, useRef, useState } from "react";
import {
  type HostInstance,
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { BottomSheet } from "./BottomSheet.tsx";
import { ClearControl, useClearStyles } from "./clear-control.tsx";
import { Icon } from "./Icon.tsx";
import { MenuList, MenuRow } from "./Menu.tsx";
import { useLatest } from "./motion.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { FieldMessage, fieldOutline } from "./TextField.tsx";
import { FieldHint, themed, useColors, useTheme } from "./theme.ts";
import { formatTime, type IsoTime, timeOptions } from "./timeOptions.ts";

export type { IsoTime };

export type TimePickerProps = {
  /** Always visible, like a TextField's. It is also the title of the sheet the times are in. */
  label: string;
  /** The chosen time, as `HH:MM` on a 24-hour clock. Leave it out while none is chosen. */
  value?: IsoTime | undefined;
  /** Called with the time the person chooses. The sheet closes itself. */
  onChange: (value: IsoTime) => void;
  /** The first time offered. Midnight unless set. */
  min?: IsoTime | undefined;
  /** The last time that may be offered. A minute to midnight unless set. */
  max?: IsoTime | undefined;
  /** Minutes from one time offered to the next, from `min`. 30 unless set. */
  step?: number;
  /** Shown in the field while no time is chosen. */
  placeholder?: string;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the value changes. */
  error?: string | undefined;
  disabled?: boolean;
  /**
   * Shows a control in the field that takes the time away, while there is one. It calls
   * `onClear`; the field shows what the app then gives it.
   */
  clearable?: boolean;
  /** Called when the person takes the time away with the control of `clearable`. */
  onClear?: (() => void) | undefined;
  /** Shows the times in a fixed locale rather than the device's. */
  locale?: string;
  /** Starts with the sheet open, for a preview or a screenshot. */
  defaultOpen?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

// As Select's field: TalkBack says that a drop-down list opens from it, VoiceOver that it is a
// button and whether it is expanded.
const ROLE =
  Platform.OS === "android"
    ? { accessibilityRole: "dropdownlist" as const }
    : { role: "button" as const };

/**
 * A field for choosing a time of day. Closed, it looks like a Select with a clock: the chosen
 * time on the locale's own clock ("9:30 AM", "09:30"). Pressed, the times from `min` to `max`,
 * `step` minutes apart, open as the rows of a bottom sheet titled with the label, with the chosen
 * one checked and in sight. Choosing one calls `onChange` with it as `HH:MM` and closes the
 * sheet; a tap outside, a drag down or Back closes it without choosing.
 */
export function TimePicker({
  label,
  value,
  onChange,
  min,
  max,
  step,
  placeholder,
  description,
  error,
  disabled = false,
  clearable = false,
  onClear,
  locale,
  defaultOpen = false,
  style,
}: TimePickerProps) {
  const styles = useStyles();
  const clear = useClearStyles();
  const fieldRef = useRef<HostInstance>(null);
  const colors = useColors();
  const [open, setOpen] = useState(defaultOpen && !disabled);
  if (disabled && open) setOpen(false);
  const isOpen = open && !disabled;
  const options = useMemo(
    () => timeOptions({ min, max, step, value }, locale),
    [min, max, step, value, locale],
  );
  const chosen = options.findIndex((option) => option.value === value);
  const shown = value === undefined ? placeholder : formatTime(value, locale) || placeholder;
  const clears = clearable && !disabled && value !== undefined;
  const hint = useContext(FieldHint);
  const outline = fieldOutline(useTheme(), colors, isOpen, error !== undefined);
  // One function for every row and every render, so that choosing draws again the two rows
  // whose check mark changed, and not the rest of the list.
  const latestRef = useLatest({ options, onChange });
  const choose = useCallback(
    (index: number) => {
      const { options: all, onChange: change } = latestRef.current;
      const option = all[index];
      if (!option) return;
      change(option.value);
      setOpen(false);
    },
    [latestRef],
  );

  return (
    <View style={[styles.field, style]}>
      <Text variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </Text>
      <View style={clear.around}>
        <Pressable
          ref={fieldRef}
          {...ROLE}
          aria-label={label}
          {...(shown === undefined ? {} : { "aria-valuetext": shown })}
          // React Native has no ARIA prop for a hint.
          accessibilityHint={error ?? description ?? hint}
          aria-disabled={disabled}
          aria-expanded={isOpen}
          disabled={disabled}
          onPress={() => setOpen(true)}
          style={[
            styles.box,
            {
              borderWidth: outline.width,
              borderColor: outline.color,
              backgroundColor: disabled ? colors.backgroundDisabled : colors.fieldBackground,
              paddingHorizontal: outline.edge,
            },
          ]}
        >
          <Text
            tone="inherit"
            numberOfLines={1}
            style={[
              styles.value,
              clears && clear.value,
              {
                color:
                  chosen >= 0
                    ? disabled
                      ? colors.textDisabled
                      : colors.fieldText
                    : colors.fieldPlaceholder,
              },
            ]}
          >
            {shown}
          </Text>
          <Icon icon={clock} size="sm" color={colors.fieldPlaceholder} />
        </Pressable>
        {clears && (
          <ClearControl
            label={label}
            fieldRef={fieldRef}
            onPress={() => onClear?.()}
            style={clear.control}
          />
        )}
      </View>
      <FieldMessage error={error} description={description} />
      <BottomSheet open={isOpen} onClose={() => setOpen(false)} title={label}>
        <MenuList
          role="list"
          label={label}
          rows={options}
          rowKey={timeKey}
          rowKind={timeKind}
          startAt={chosen >= 0 ? chosen : undefined}
          renderRow={(option, index) => (
            <MenuRow
              role="button"
              label={option.label}
              selected={index === chosen}
              index={index}
              onPress={choose}
            />
          )}
        />
      </BottomSheet>
    </View>
  );
}

const timeKey = (option: { value: IsoTime }) => option.value;

const timeKind = () => "line" as const;

const useStyles = themed(({ radius, size, space }) =>
  StyleSheet.create({
    field: {
      alignSelf: "stretch",
      gap: space[1],
    },
    // As Select's box: the outline is drawn inside this height.
    box: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
      minHeight: size.touch.controlMd,
      borderRadius: radius.md,
    },
    value: {
      flex: 1,
    },
  }),
);
