import { useCallback, useState } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { BottomSheet } from "./BottomSheet.tsx";
import { matchOptions } from "./comboboxMatches.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { MenuList, MenuRow } from "./Menu.tsx";
import { useLatest } from "./motion.ts";
import { SearchBox } from "./SearchField.tsx";
import type { SelectOption } from "./Select.tsx";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { FieldMessage, fieldOutline } from "./TextField.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type ComboboxProps<Value extends string> = {
  /** Always visible, as on a TextField. It is also the title of the sheet the options are in. */
  label: string;
  options: readonly SelectOption<Value>[];
  /** The chosen option, or none. */
  value?: Value | undefined;
  /** Called with the option the person chooses. The sheet closes itself. */
  onChange: (value: Value) => void;
  /** Shown in the box while nothing is chosen, and in the sheet's search field. */
  placeholder?: string;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the value changes. */
  error?: string | undefined;
  disabled?: boolean;
  /** Said in the sheet when no option matches, in place of `noMatches` from the Labels. */
  emptyLabel?: string;
  /** Starts with the sheet open, for a preview or a screenshot. */
  defaultOpen?: boolean;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * A field for choosing one option from a long list by typing part of its name. Closed it looks
 * like a Select; pressed, a bottom sheet titled with the label opens with a search field, which
 * takes the focus and brings up the keyboard, over the options. What is typed narrows them to
 * those whose label holds it, those that start with it first. Choosing one, or the keyboard's
 * search key for the first, calls `onChange` and closes the sheet; a tap outside, a drag down or
 * the back button closes it without choosing. When nothing matches, the sheet says so.
 */
export function Combobox<Value extends string>({
  label,
  options,
  value,
  onChange,
  placeholder,
  description,
  error,
  disabled = false,
  emptyLabel,
  defaultOpen = false,
  style,
}: ComboboxProps<Value>) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const [open, setOpen] = useState(defaultOpen && !disabled);
  if (disabled && open) setOpen(false);
  const isOpen = open && !disabled;
  const [query, setQuery] = useState("");
  const shown = matchOptions(options, query);
  const chosen = options.find((option) => option.value === value);
  const outline = fieldOutline(useTheme(), colors, isOpen, error !== undefined);
  const close = () => {
    setOpen(false);
    // The sheet opens on every option again.
    setQuery("");
  };
  // One function for every row and every render, so that a row is drawn again only when what
  // it shows changes.
  const latestRef = useLatest({ shown, onChange });
  const choose = useCallback(
    (index: number) => {
      const { shown: rows, onChange: change } = latestRef.current;
      const option = rows[index];
      if (!option || option.disabled) return;
      change(option.value);
      setOpen(false);
      setQuery("");
    },
    [latestRef],
  );

  return (
    <View style={[styles.field, style]}>
      <Text variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </Text>
      <Pressable
        role="combobox"
        aria-label={label}
        {...(chosen === undefined ? {} : { "aria-valuetext": chosen.label })}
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
              color: chosen
                ? disabled
                  ? colors.textDisabled
                  : colors.fieldText
                : colors.fieldPlaceholder,
            },
          ]}
        >
          {chosen?.label ?? placeholder}
        </Text>
        <Icon name="chevrons-up-down" size="sm" color={colors.fieldPlaceholder} />
      </Pressable>
      <FieldMessage error={error} description={description} />
      <BottomSheet open={isOpen} onClose={close} title={label}>
        <SearchBox
          label={label}
          {...(placeholder === undefined ? {} : { placeholder })}
          value={query}
          onChange={setQuery}
          onSubmit={() => choose(0)}
          autoFocus={!defaultOpen}
        />
        {shown.length === 0 ? (
          <View role="status" aria-live="polite" style={styles.empty}>
            <Text variant="detail" tone="secondary">
              {emptyLabel ?? labels.noMatches}
            </Text>
          </View>
        ) : (
          <MenuList
            role="list"
            label={label}
            rows={shown}
            rowKey={optionKey}
            renderRow={(option, index) => (
              <MenuRow
                role="button"
                label={option.label}
                description={option.description}
                disabled={option.disabled === true}
                selected={option.value === value}
                index={index}
                onPress={choose}
              />
            )}
          />
        )}
      </BottomSheet>
    </View>
  );
}

const optionKey = (option: SelectOption<string>) => option.value;

const useStyles = themed(({ radius, size, space }) =>
  StyleSheet.create({
    field: {
      alignSelf: "stretch",
      gap: space[1],
    },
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
    // Where the rows would be, as far in as a row's label.
    empty: {
      paddingHorizontal: space[3],
      paddingVertical: space[2],
    },
  }),
);
