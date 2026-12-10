import { x } from "@acme/tokens/icons";
import { useState } from "react";
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";
import { Chip } from "./Chip.tsx";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type TagInputSize = "sm" | "md";

export type TagInputProps = {
  label: string;
  values?: readonly string[];
  defaultValues?: readonly string[];
  suggestions?: readonly string[];
  placeholder?: string;
  description?: string;
  error?: string;
  maxTags?: number;
  allowDuplicates?: boolean;
  disabled?: boolean;
  size?: TagInputSize;
  removeLabel?: string;
  onValuesChange?: (values: string[]) => void;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      gap: space[1],
    },
    box: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: space[1],
      paddingHorizontal: space[2],
      paddingVertical: space[1],
      borderWidth: border.width.thin,
      borderRadius: radius.md,
    },
    disabled: {
      opacity: 0.5,
    },
    input: {
      flex: 1,
      minWidth: 80,
      paddingVertical: space[1],
    },
    suggestions: {
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      padding: space[1],
      gap: 2,
    },
    suggestion: {
      paddingHorizontal: space[2],
      paddingVertical: space[2],
      borderRadius: radius.sm,
    },
  }),
);

export function TagInput(props: TagInputProps) {
  const styles = useStyles();
  const colors = useColors();
  const defaults = useDefaults("TagInput");
  const labels = useLabels();
  const {
    label,
    defaultValues = [],
    suggestions,
    placeholder,
    description,
    error,
    maxTags,
    allowDuplicates = false,
    disabled = false,
    onValuesChange,
    style,
  } = props;
  const size = props.size ?? defaults.size ?? "md";
  const _removeLabel = props.removeLabel ?? labels.removeItem;
  const controlled = props.values !== undefined;
  const [uncontrolled, setUncontrolled] = useState<string[]>([...defaultValues]);
  const [draft, setDraft] = useState("");
  const current = controlled ? (props.values ?? []) : uncontrolled;
  const atLimit = maxTags !== undefined && current.length >= maxTags;

  const commit = (raw: string) => {
    const nextTag = raw.trim();
    if (!nextTag || atLimit) return;
    if (!allowDuplicates && current.some((item) => item.toLowerCase() === nextTag.toLowerCase())) {
      return;
    }
    const next = [...current, nextTag];
    if (!controlled) setUncontrolled(next);
    onValuesChange?.(next);
    setDraft("");
  };

  const remove = (index: number) => {
    if (disabled) return;
    const next = current.filter((_, i) => i !== index);
    if (!controlled) setUncontrolled(next);
    onValuesChange?.(next);
  };

  const filtered = (suggestions ?? []).filter((item) => {
    if (!allowDuplicates && current.some((t) => t.toLowerCase() === item.toLowerCase())) {
      return false;
    }
    const q = draft.trim().toLowerCase();
    return !q || item.toLowerCase().includes(q);
  });

  return (
    <View style={[styles.root, style]} accessibilityLabel={`${label} (${size})`}>
      <Text variant="label">{label}</Text>
      <View
        style={[
          styles.box,
          {
            borderColor: error ? colors.fieldBorderInvalid : colors.fieldBorder,
            backgroundColor: colors.fieldBackground,
          },
          disabled && styles.disabled,
        ]}
      >
        {current.map((tag, index) => (
          <Chip
            key={`${tag}-${index}`}
            variant="standard"
            label={tag}
            iconStart={x}
            disabled={disabled}
            onPress={() => remove(index)}
          />
        ))}
        <TextInput
          style={[styles.input, { color: colors.fieldText }]}
          value={draft}
          editable={!disabled && !atLimit}
          placeholder={current.length === 0 ? placeholder : undefined}
          placeholderTextColor={colors.fieldPlaceholder}
          accessibilityLabel={label}
          onChangeText={(text) => {
            if (text.endsWith(",")) {
              commit(text.slice(0, -1));
            } else {
              setDraft(text);
            }
          }}
          onSubmitEditing={() => commit(draft)}
        />
      </View>
      {!disabled && !atLimit && draft.trim().length > 0 && filtered.length > 0 ? (
        <View
          style={[
            styles.suggestions,
            { borderColor: colors.menuBorder, backgroundColor: colors.menuBackground },
          ]}
        >
          {filtered.map((item) => (
            <Pressable key={item} onPress={() => commit(item)} style={styles.suggestion}>
              <Text variant="body">{item}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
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
