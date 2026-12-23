import { chevronsUpDown } from "@acme/tokens/icons";
import { useCallback, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { BottomSheet } from "./BottomSheet.tsx";
import { Icon } from "./Icon.tsx";
import { MenuList, MenuRow } from "./Menu.tsx";
import { useLatest } from "./motion.ts";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { FieldMessage, fieldOutline } from "./TextField.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type SelectOption<Value extends string> = {
  value: Value;
  label: string;
  /** A line under the label in the list. */
  description?: string;
  /** Shown, and cannot be chosen. */
  disabled?: boolean;
};

export type SelectProps<Value extends string> = {
  /** Always visible, as on a TextField. It is also the title of the sheet the options are in. */
  label: string;
  options: readonly SelectOption<Value>[];
  /** Shown in the box while nothing is chosen. */
  placeholder?: string;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the value changes. */
  error?: string | undefined;
  disabled?: boolean;
  /** Starts with the list open, for a preview or a screenshot. */
  defaultOpen?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
} & (
  | {
      multiple?: false;
      /** The chosen option, or none. */
      value?: Value | undefined;
      /** Called with the option the person chooses. The list closes itself. */
      onChange: (value: Value) => void;
    }
  | {
      /**
       * Lets the person choose any number of options: each is a check box in the sheet, which
       * stays open as they are checked, and the field shows the chosen labels in the options'
       * order.
       */
      multiple: true;
      /** The chosen options. */
      values: readonly Value[];
      /** Called with the chosen options, in the options' order, as each is checked or not. */
      onValuesChange: (values: Value[]) => void;
    }
);

// TalkBack says that a drop-down list opens from the field. iOS has no such trait: VoiceOver
// says it is a button, and whether it is expanded. A drop-down list has no ARIA role, so
// Android keeps the older prop.
const ROLE =
  Platform.OS === "android"
    ? { accessibilityRole: "dropdownlist" as const }
    : { role: "button" as const };

/**
 * A field for choosing one option from a list too long to show at once. Closed it looks like a
 * TextField; pressed, its options open as the rows of a bottom sheet titled with the label, the
 * chosen one marked with a check. Choosing one calls `onChange` and closes the sheet; a tap
 * outside, a drag down or the back button closes it without choosing.
 *
 * With `multiple`, each option is a check box: checking one calls `onValuesChange` with all the
 * checked ones and keeps the sheet open, which closes the same ways.
 */
export function Select<Value extends string>(props: SelectProps<Value>) {
  const {
    label,
    options,
    placeholder,
    description,
    error,
    disabled = false,
    defaultOpen = false,
    style,
  } = props;
  const multiple = props.multiple === true;
  const value = props.multiple === true ? undefined : props.value;
  const rawValues = props.multiple === true ? props.values : undefined;
  const values: readonly Value[] = rawValues ?? EMPTY_VALUES;
  const selectedSet = useMemo(() => (rawValues ? new Set(rawValues) : undefined), [rawValues]);
  const styles = useStyles();
  const colors = useColors();
  const [open, setOpen] = useState(defaultOpen && !disabled);
  if (disabled && open) setOpen(false);
  const isOpen = open && !disabled;
  const chosen = multiple
    ? options.filter((option) => selectedSet?.has(option.value) === true)
    : options.filter((option) => option.value === value);
  // In the options' order, as the web's field shows them.
  const shown = chosen.length === 0 ? placeholder : chosen.map((option) => option.label).join(", ");
  // While its list is open the field is the one in use, and is outlined as a TextField is
  // while it has focus.
  const outline = fieldOutline(useTheme(), colors, isOpen, error !== undefined);
  // One function for every option and every render, so that choosing draws again the two
  // options whose check mark changed, and not the rest of the list.
  const latestRef = useLatest({ options, props, values });
  const choose = useCallback(
    (index: number) => {
      const { options: all, props: given, values: checked } = latestRef.current;
      const option = all[index];
      if (!option || option.disabled) return;
      if (given.multiple === true) {
        const next = new Set(checked);
        if (next.has(option.value)) next.delete(option.value);
        else next.add(option.value);
        given.onValuesChange(all.map((item) => item.value).filter((v) => next.has(v)));
        return;
      }
      given.onChange(option.value);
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
        // React Native has no ARIA prop for a hint.
        accessibilityHint={error ?? description}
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
            {
              color:
                chosen.length > 0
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
      <FieldMessage error={error} description={description} />
      <BottomSheet open={isOpen} onClose={() => setOpen(false)} title={label}>
        <MenuList
          role="list"
          label={label}
          rows={options}
          rowKey={optionKey}
          rowKind={optionKind}
          renderRow={(option, index) => (
            <MenuRow
              role={multiple ? "checkbox" : "button"}
              label={option.label}
              description={option.description}
              disabled={option.disabled === true}
              selected={multiple ? selectedSet?.has(option.value) === true : option.value === value}
              index={index}
              onPress={choose}
            />
          )}
        />
      </BottomSheet>
    </View>
  );
}

const EMPTY_VALUES: readonly never[] = [];

const optionKey = (option: SelectOption<string>) => option.value;

// A description wraps as the sheet's width lets it, so its row has to be measured.
const optionKind = (option: SelectOption<string>) =>
  option.description ? undefined : ("line" as const);

const useStyles = themed(({ radius, size, space }) =>
  StyleSheet.create({
    field: {
      alignSelf: "stretch",
      gap: space[1],
    },
    // The outline is drawn inside this height, so the box is as tall as a TextField's whatever
    // its state.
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
