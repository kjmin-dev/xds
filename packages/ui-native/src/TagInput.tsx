import { x } from "@acme/tokens/icons";
import { type ComponentRef, useRef, useState } from "react";
import {
  type GestureResponderEvent,
  ScrollView,
  type StyleProp,
  StyleSheet,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";
import { Chip } from "./Chip.tsx";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";
import { addTag, isFull, removeTagLabel, tagSuggestions } from "./tagEntry.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useControl } from "./theme.ts";

export type TagInputSize = "sm" | "md";

export type TagInputProps = {
  label: string;
  values?: readonly string[];
  defaultValues?: readonly string[];
  /** Listed under the field while it has the focus: those that hold what is typed. */
  suggestions?: readonly string[];
  placeholder?: string;
  description?: string;
  error?: string;
  /** The field takes no more tags than this. */
  maxTags?: number;
  /** Takes a tag that is there already. Case does not tell two tags apart. */
  allowDuplicates?: boolean;
  disabled?: boolean;
  size?: TagInputSize;
  /** Names a tag's remove button, `{name}` standing for the tag: `removeItem` of `Labels`. */
  removeLabel?: string;
  onValuesChange?: (values: string[]) => void;
  style?: StyleProp<ViewStyle>;
};

const useStyles = themed(({ border, radius, size, space }) =>
  StyleSheet.create({
    root: {
      gap: space[1],
    },
    box: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      alignContent: "stretch",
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
      // As high as its line, so that a tap beside the text is one on the field.
      alignSelf: "stretch",
      minWidth: 80,
      paddingVertical: space[1],
    },
    // As high as the tags, for when they push it to a line of its own.
    besideTags: {
      minHeight: size.touch.chip,
    },
    small: {
      paddingVertical: space["0_5"],
    },
    suggestions: {
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      // Four rows and a part of the next, which tells that there are more.
      maxHeight: size.touch.targetMin * 4.5,
    },
    suggestion: {
      minHeight: size.touch.targetMin,
      justifyContent: "center",
      paddingHorizontal: space[3],
      paddingVertical: space[2],
    },
  }),
);

/**
 * A field that takes several tags. Return or a comma makes what is typed a tag, a press on a tag
 * or Backspace in the empty field takes one out, and the suggestions under the field add theirs.
 */
export function TagInput(props: TagInputProps) {
  const styles = useStyles();
  const colors = useColors();
  const control = useControl();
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
  const removeLabel = props.removeLabel ?? labels.removeItem;
  const controlled = props.values !== undefined;
  const [uncontrolled, setUncontrolled] = useState<string[]>([...defaultValues]);
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const current = controlled ? (props.values ?? []) : uncontrolled;
  const rules = { maxTags, allowDuplicates };

  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const suggested = focused && !disabled ? tagSuggestions(suggestions, draft, current, rules) : [];

  const change = (next: string[]) => {
    if (!controlled) setUncontrolled(next);
    onValuesChange?.(next);
  };

  const commit = (typed: string) => {
    const next = addTag(current, typed, rules);
    if (!next) return;
    change(next);
    setDraft("");
  };

  const remove = (index: number) => {
    if (!disabled) change(current.filter((_, i) => i !== index));
  };

  return (
    <View style={[styles.root, style]}>
      <Text variant="label">{label}</Text>
      <View
        role="group"
        aria-label={label}
        style={[
          styles.box,
          {
            minHeight: size === "sm" ? control.controlSm : control.controlMd,
            borderColor: error ? colors.fieldBorderInvalid : colors.fieldBorder,
            backgroundColor: colors.fieldBackground,
          },
          size === "sm" && styles.small,
          disabled && styles.disabled,
        ]}
      >
        {current.map((tag, index) => (
          // Named for what a press does. The chip in it is pressed, and says only the tag.
          <View
            key={`${tag}-${index}`}
            accessible
            role="button"
            aria-label={removeTagLabel(removeLabel, tag)}
            aria-disabled={disabled}
          >
            <Chip
              variant="standard"
              label={tag}
              iconStart={x}
              disabled={disabled}
              onPress={() => remove(index)}
            />
          </View>
        ))}
        <TextInput
          ref={inputRef}
          style={[
            styles.input,
            current.length > 0 && styles.besideTags,
            { color: colors.fieldText },
          ]}
          value={draft}
          editable={!disabled && !isFull(current, maxTags)}
          placeholder={current.length === 0 ? placeholder : undefined}
          placeholderTextColor={colors.fieldPlaceholder}
          aria-label={label}
          aria-invalid={Boolean(error)}
          accessibilityHint={error ?? description}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChangeText={(text) => {
            if (text.endsWith(",")) {
              commit(text.slice(0, -1));
            } else {
              setDraft(text);
            }
          }}
          onKeyPress={({ nativeEvent }) => {
            if (nativeEvent.key === "Backspace" && draft === "" && current.length > 0) {
              remove(current.length - 1);
            }
          }}
          // The field keeps the focus for the next tag. With nothing typed the return key closes
          // the keyboard, as in any other field.
          submitBehavior="submit"
          onSubmitEditing={() => {
            if (draft.trim()) commit(draft);
            else inputRef.current?.blur();
          }}
        />
      </View>
      {suggested.length > 0 ? (
        <ScrollView
          role="list"
          aria-label={label}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          style={[
            styles.suggestions,
            { borderColor: colors.menuBorder, backgroundColor: colors.menuBackground },
          ]}
        >
          {suggested.map((item) => (
            <Suggestion key={item} label={item} onChoose={() => commit(item)} />
          ))}
        </ScrollView>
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

/** How far a finger may move and still have pressed, in points. */
const PRESS_SLOP = 10;

/**
 * A suggestion. It follows the touch itself and is no `Pressable`: in a page that closes the
 * keyboard on a tap, as a scroll view does unless it is told otherwise, the scroll view takes the
 * tap from a `Pressable`, and the list would be gone before a second one.
 */
function Suggestion({ label, onChoose }: { label: string; onChoose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const start = useRef<{ x: number; y: number }>(undefined);
  const [pressed, setPressed] = useState(false);
  const moved = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => {
    const from = start.current;
    return !from || Math.hypot(pageX - from.x, pageY - from.y) > PRESS_SLOP;
  };
  const release = () => {
    start.current = undefined;
    setPressed(false);
  };
  return (
    <View
      accessible
      role="button"
      aria-label={label}
      // Takes the tap where the page lets it, which leaves the keyboard open.
      onStartShouldSetResponder={() => true}
      onTouchStart={({ nativeEvent: { pageX, pageY } }) => {
        start.current = { x: pageX, y: pageY };
        setPressed(true);
      }}
      onTouchMove={(event) => {
        if (moved(event)) release();
      }}
      onTouchCancel={release}
      onTouchEnd={(event) => {
        const chosen = !moved(event);
        release();
        if (chosen) onChoose();
      }}
      style={[styles.suggestion, pressed && { backgroundColor: colors.menuItemBackgroundPressed }]}
    >
      <Text variant="body">{label}</Text>
    </View>
  );
}
