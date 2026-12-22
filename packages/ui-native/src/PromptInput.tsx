import { paperclip, send, square, x } from "@acme/tokens/icons";
import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { Icon } from "./Icon.tsx";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import { promptEdited, promptHeights } from "./promptText.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export type PromptOption = {
  value: string;
  label: string;
};

export type PromptAttachment = {
  id: string;
  label: string;
};

export type PromptInputProps = {
  label: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  streaming?: boolean;
  models?: readonly PromptOption[];
  model?: string;
  attachments?: readonly PromptAttachment[];
  submitLabel?: string;
  stopLabel?: string;
  attachLabel?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  onStop?: () => void;
  onModelChange?: (model: string) => void;
  onAttach?: () => void;
  onRemoveAttachment?: (id: string) => void;
  onTrigger?: (trigger: string, query: string) => void;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border, radius, space, typography }) =>
  StyleSheet.create({
    root: {
      borderWidth: border.width.thin,
      borderRadius: radius.lg,
      padding: space[2],
      gap: space[2],
    },
    disabled: {
      opacity: 0.6,
    },
    attachments: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: space["1_5"],
    },
    attachment: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
      paddingStart: space[2],
      paddingEnd: space[1],
      paddingVertical: space["0_5"],
      borderRadius: radius.full,
    },
    removeButton: {
      padding: space["0_5"],
    },
    input: {
      paddingHorizontal: space[1],
      paddingVertical: space[1],
      fontSize: typography.body.fontSize,
      lineHeight: typography.body.lineHeight,
      fontFamily: typography.body.fontFamily,
      textAlignVertical: "top",
    },
    toolbar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
    },
    toolbarLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: space["1_5"],
      flex: 1,
    },
    modelsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
    },
    modelPill: {
      paddingHorizontal: space[2],
      paddingVertical: space[1],
      borderRadius: radius.full,
      borderWidth: border.width.thin,
    },
  }),
);

export function PromptInput({
  label,
  value,
  placeholder,
  disabled = false,
  streaming = false,
  models,
  model,
  attachments,
  submitLabel: givenSubmitLabel,
  stopLabel: givenStopLabel,
  attachLabel: givenAttachLabel,
  onChange,
  onSubmit,
  onStop,
  onModelChange,
  onAttach,
  onRemoveAttachment,
  onTrigger,
  style,
}: PromptInputProps) {
  const styles = useStyles();
  const colors = useColors();
  const { space, typography } = useTheme();
  const { fontScale } = useWindowDimensions();
  const labels = useLabels();
  const submitLabel = givenSubmitLabel ?? labels.send;
  const stopLabel = givenStopLabel ?? labels.stop;
  const attachLabel = givenAttachLabel ?? labels.attach;
  const [focused, setFocused] = useState(false);

  // Only read, and never given to the field, which keeps its caret when a value comes back.
  const selectionEnd = useRef(value.length);

  const canSubmit = !disabled && value.trim().length > 0;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.fieldBackground,
          borderColor: focused ? colors.fieldBorderFocus : colors.fieldBorder,
        },
        disabled && styles.disabled,
        style,
      ]}
    >
      {attachments && attachments.length > 0 ? (
        <View style={styles.attachments}>
          {attachments.map((att) => (
            <View
              key={att.id}
              style={[styles.attachment, { backgroundColor: colors.chipBackground }]}
            >
              <Text variant="footnote" tone="inherit" style={{ color: colors.chipText }}>
                {att.label}
              </Text>
              {onRemoveAttachment ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={labels.removeItem.replace("{name}", att.label)}
                  disabled={disabled}
                  onPress={() => onRemoveAttachment(att.id)}
                  style={styles.removeButton}
                >
                  <Icon icon={x} size="xs" color={colors.chipText} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={colors.fieldPlaceholder}
        editable={!disabled}
        multiline
        onChangeText={(next) =>
          promptEdited(
            { previous: value, next, selectionEnd: selectionEnd.current },
            { onChange, onTrigger },
          )
        }
        onSelectionChange={({ nativeEvent }) => {
          selectionEnd.current = nativeEvent.selection.end;
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        // As tall as its text between the two, and then it scrolls.
        style={[
          styles.input,
          promptHeights(typography.body.lineHeight, fontScale, space[1]),
          { color: colors.fieldText },
        ]}
      />
      <View style={styles.toolbar}>
        <View style={styles.toolbarLeft}>
          {onAttach ? (
            <IconButton
              variant="ghost"
              size="sm"
              icon={paperclip}
              label={attachLabel}
              disabled={disabled}
              onPress={onAttach}
            />
          ) : null}
          {models && models.length > 0 ? (
            <ScrollView
              horizontal
              accessibilityRole="radiogroup"
              accessibilityLabel={labels.model}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modelsRow}
            >
              {models.map((option) => {
                const selected = option.value === model;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected, disabled }}
                    disabled={disabled}
                    onPress={() => onModelChange?.(option.value)}
                    style={[
                      styles.modelPill,
                      {
                        backgroundColor: selected
                          ? colors.chipSelectedBackground
                          : colors.chipBackground,
                        borderColor: selected ? colors.chipSelectedBorder : "transparent",
                      },
                    ]}
                  >
                    <Text
                      variant="footnote"
                      tone="inherit"
                      style={{ color: selected ? colors.chipSelectedText : colors.chipText }}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
        {streaming ? (
          <IconButton variant="danger" size="sm" icon={square} label={stopLabel} onPress={onStop} />
        ) : (
          <IconButton
            variant="primary"
            size="sm"
            icon={send}
            label={submitLabel}
            disabled={!canSubmit}
            onPress={() => {
              if (canSubmit) onSubmit?.(value);
            }}
          />
        )}
      </View>
    </View>
  );
}
