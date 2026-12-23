import { chevronsUpDown, x } from "@acme/tokens/icons";
import { memo, useCallback, useMemo, useState } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { BottomSheet } from "./BottomSheet.tsx";
import {
  matchOptions,
  removeItemLabel,
  removeOptionValue,
  selectedOptions,
  toggleOptionValues,
} from "./comboboxMatches.ts";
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
} & (
  | {
      multiple?: false;
      /** The chosen option, or none. */
      value?: Value | undefined;
      /** Called with the option the person chooses. The sheet closes itself. */
      onChange: (value: Value) => void;
    }
  | {
      /**
       * Lets the person choose any number of options shown as removable tags in the field.
       * Choosing an option in the sheet toggles it and keeps the sheet open.
       */
      multiple: true;
      /** The chosen options. */
      values: readonly Value[];
      /** Called with the chosen options, in the options' order, as each is toggled or removed. */
      onValuesChange: (values: Value[]) => void;
    }
);

/**
 * A field for choosing one option, or with `multiple` any number of options shown as removable
 * tags, from a long list by typing part of its name. Closed it looks like a Select; pressed, a
 * bottom sheet titled with the label opens with a search field, which takes the focus and brings
 * up the keyboard, over the options. What is typed narrows them to those whose label holds it,
 * those that start with it first.
 */
export function Combobox<Value extends string>(props: ComboboxProps<Value>) {
  const {
    label,
    options,
    placeholder,
    description,
    error,
    disabled = false,
    emptyLabel,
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
  const labels = useLabels();
  const [open, setOpen] = useState(defaultOpen && !disabled);
  const [query, setQuery] = useState("");
  if (disabled && open) setOpen(false);
  const isOpen = open && !disabled;
  const shown = matchOptions(options, query);
  const chosen = multiple ? undefined : options.find((option) => option.value === value);
  const selected = multiple ? selectedOptions(options, values) : [];
  const outline = fieldOutline(useTheme(), colors, isOpen, error !== undefined);
  const close = () => {
    setOpen(false);
    // The sheet opens on every option again.
    setQuery("");
  };
  // One function for every row and every render, so that a row is drawn again only when what
  // it shows changes.
  const latestRef = useLatest({ options, shown, props, values, disabled });
  const choose = useCallback(
    (index: number) => {
      const { options: all, shown: rows, props: given, values: checked } = latestRef.current;
      const option = rows[index];
      if (!option || option.disabled) return;
      if (given.multiple === true) {
        given.onValuesChange(toggleOptionValues(all, checked, option.value));
      } else {
        given.onChange(option.value);
        setOpen(false);
      }
      setQuery("");
    },
    [latestRef, setOpen, setQuery],
  );
  const removeTagAt = useCallback(
    (index: number) => {
      const { options: all, props: given, values: checked, disabled: off } = latestRef.current;
      if (off || given.multiple !== true) return;
      const option = selectedOptions(all, checked)[index];
      if (!option) return;
      given.onValuesChange(removeOptionValue(all, checked, option.value));
    },
    [latestRef],
  );

  const boxStyle = {
    borderWidth: outline.width,
    borderColor: outline.color,
    backgroundColor: disabled ? colors.backgroundDisabled : colors.fieldBackground,
    paddingHorizontal: outline.edge,
  };

  return (
    <View style={[styles.field, style]}>
      <Text variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </Text>
      {multiple && selected.length > 0 ? (
        <View style={[styles.box, styles.multiBox, boxStyle]}>
          {/* Underlying trigger lets empty space open the sheet while keeping each tag button
              independently focusable and tappable for screen readers and touch. */}
          <Pressable
            role="combobox"
            aria-label={label}
            aria-valuetext={selected.map((option) => option.label).join(", ")}
            // React Native has no ARIA prop for a hint.
            accessibilityHint={error ?? description}
            aria-disabled={disabled}
            aria-expanded={isOpen}
            disabled={disabled}
            onPress={() => setOpen(true)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.tags} pointerEvents="box-none">
            {selected.map((option, index) => (
              <ComboboxTag
                key={option.value}
                index={index}
                label={option.label}
                removeLabel={removeItemLabel(labels.removeItem, option.label)}
                disabled={disabled}
                onRemove={removeTagAt}
              />
            ))}
          </View>
          <View pointerEvents="none">
            <Icon icon={chevronsUpDown} size="sm" color={colors.fieldPlaceholder} />
          </View>
        </View>
      ) : (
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
          style={[styles.box, boxStyle]}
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
          <Icon icon={chevronsUpDown} size="sm" color={colors.fieldPlaceholder} />
        </Pressable>
      )}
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
            rowKind={optionKind}
            renderRow={(option, index) => (
              <MenuRow
                role={multiple ? "checkbox" : "button"}
                label={option.label}
                description={option.description}
                disabled={option.disabled === true}
                selected={
                  multiple ? selectedSet?.has(option.value) === true : option.value === value
                }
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

type ComboboxTagProps = {
  index: number;
  label: string;
  removeLabel: string;
  disabled: boolean;
  onRemove: (index: number) => void;
};

const ComboboxTag = memo(({ index, label, removeLabel, disabled, onRemove }: ComboboxTagProps) => {
  const styles = useStyles();
  const colors = useColors();
  const foreground = disabled ? colors.chipDisabledText : colors.chipText;
  const background = disabled ? colors.chipDisabledBackground : colors.chipBackground;
  return (
    <Pressable
      role="button"
      aria-label={removeLabel}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => onRemove(index)}
      style={({ pressed }) => [
        styles.tag,
        { backgroundColor: pressed ? colors.chipBackgroundPressed : background },
      ]}
    >
      <Text variant="label" tone="inherit" numberOfLines={1} style={{ color: foreground }}>
        {label}
      </Text>
      <Icon icon={x} size="sm" color={foreground} />
    </Pressable>
  );
});

const EMPTY_VALUES: readonly never[] = [];

const optionKey = (option: SelectOption<string>) => option.value;

// A description wraps as the sheet's width lets it, so its row has to be measured.
const optionKind = (option: SelectOption<string>) =>
  option.description ? undefined : ("line" as const);

const useStyles = themed(({ radius, size, space }) => {
  const control = size.touch;
  return StyleSheet.create({
    field: {
      alignSelf: "stretch",
      gap: space[1],
    },
    box: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
      minHeight: control.controlMd,
      borderRadius: radius.md,
    },
    multiBox: {
      paddingVertical: space[1],
    },
    value: {
      flex: 1,
    },
    tags: {
      flex: 1,
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: space[2],
    },
    // Full touch target inside the layout box so adjacent wrapping tags never overlap.
    tag: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: space[1],
      minWidth: control.targetMin,
      minHeight: control.targetMin,
      paddingHorizontal: space[3],
      borderRadius: radius.full,
    },
    // Where the rows would be, as far in as a row's label.
    empty: {
      paddingHorizontal: space[3],
      paddingVertical: space[2],
    },
  });
});
