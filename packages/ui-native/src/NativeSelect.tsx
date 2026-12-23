import { chevronsUpDown } from "@acme/tokens/icons";
import { useCallback, useState } from "react";
import {
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { BottomSheet } from "./BottomSheet.tsx";
import { useDefaults } from "./defaults.ts";
import { Icon } from "./Icon.tsx";
import { MenuList, MenuRow } from "./Menu.tsx";
import { useLatest } from "./motion.ts";
import { PartText as Text } from "./Text.tsx";
import { FieldMessage, fieldOutline } from "./TextField.tsx";
import { controlHeight, themed, useColors, useControl, useTheme } from "./theme.ts";

export type NativeSelectSize = "sm" | "md" | "lg";

export type NativeSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type NativeSelectProps = {
  /** Visible field label and sheet title. */
  label: string;
  /** Selectable options. */
  options: readonly NativeSelectOption[];
  /** Currently selected option value. */
  value?: string;
  /** Placeholder shown when no option is selected. */
  placeholder?: string;
  /** Control height size: `"sm"`, `"md"`, or `"lg"`. */
  size?: NativeSelectSize;
  /** Disables interaction when true. */
  disabled?: boolean;
  /** Validation error message shown below the field. */
  error?: string;
  /** Called with the newly selected option value. */
  onChange?: (value: string) => void;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

const ROLE =
  Platform.OS === "android"
    ? { accessibilityRole: "dropdownlist" as const }
    : { role: "button" as const };

/**
 * Lightweight native-style single-choice select control. On touch platforms it opens the
 * options in a native bottom sheet.
 */
export function NativeSelect({
  label,
  options,
  value,
  placeholder,
  size: givenSize,
  disabled = false,
  error,
  onChange,
  style,
}: NativeSelectProps) {
  const defaults = useDefaults("NativeSelect");
  const size = givenSize ?? defaults.size ?? "md";

  const styles = useStyles();
  const colors = useColors();
  const control = useControl();
  const [open, setOpen] = useState(false);

  const isOpen = open && !disabled;
  const chosen = options.find((option) => option.value === value);
  const shown = chosen?.label ?? placeholder;
  const outline = fieldOutline(useTheme(), colors, isOpen, error !== undefined);

  const latestRef = useLatest({ options, onChange });
  const choose = useCallback(
    (index: number) => {
      const option = latestRef.current.options[index];
      if (!option || option.disabled) return;
      latestRef.current.onChange?.(option.value);
      setOpen(false);
    },
    [latestRef],
  );

  return (
    <View style={[styles.field, style]}>
      <Text variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </Text>
      <Pressable
        {...ROLE}
        aria-label={label}
        {...(shown === undefined ? {} : { "aria-valuetext": shown })}
        accessibilityHint={error}
        aria-disabled={disabled}
        aria-expanded={isOpen}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.box,
          {
            minHeight: controlHeight(control, size),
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
            {
              color:
                chosen !== undefined
                  ? disabled
                    ? colors.textDisabled
                    : colors.fieldText
                  : colors.fieldPlaceholder,
            },
          ]}
        >
          {shown}
        </Text>
        <Icon icon={chevronsUpDown} size="sm" color={colors.fieldPlaceholder} />
      </Pressable>
      <FieldMessage error={error} />
      <BottomSheet open={isOpen} onClose={() => setOpen(false)} title={label}>
        <MenuList
          role="list"
          label={label}
          rows={options}
          rowKey={optionKey}
          rowKind={optionKind}
          renderRow={(option, index) => (
            <MenuRow
              role="button"
              label={option.label}
              disabled={option.disabled === true}
              selected={option.value === value}
              index={index}
              onPress={choose}
            />
          )}
        />
      </BottomSheet>
    </View>
  );
}

const optionKey = (option: NativeSelectOption) => option.value;

const optionKind = () => "line" as const;

const useStyles = themed(({ radius, space }) =>
  StyleSheet.create({
    field: {
      alignSelf: "stretch",
      gap: space[1],
    },
    box: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
      borderRadius: radius.md,
    },
    value: {
      flex: 1,
    },
  }),
);
