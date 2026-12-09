import { x } from "@acme/tokens/icons";
import {
  addTagValue,
  classes,
  filterTagSuggestions,
  formatRemoveTagLabel,
  isControlled,
  removeTagAt,
  rootAttributes,
  rootPart,
  TAG_INPUT_PARTS,
  type TagInputBaseProps,
} from "@acme/ui-core";
import { type KeyboardEvent, useId, useState } from "react";
import { Chip } from "./Chip.tsx";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { TagInputSize } from "@acme/ui-core";

export type TagInputProps = TagInputBaseProps &
  RootProps & {
    onValuesChange?: (values: string[]) => void;
  };

/** Multi-chip tag entry field with keyboard commit, removal, and optional suggestions. */
export function TagInput(props: TagInputProps) {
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
    className,
    style,
  } = props;
  const size = props.size ?? defaults.size ?? "md";
  const removeLabel = props.removeLabel ?? labels.removeItem;

  const controlled = isControlled(props, "values");
  const [uncontrolled, setUncontrolled] = useState<string[]>([...defaultValues]);
  const current = controlled ? (props.values ?? []) : uncontrolled;
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const inputId = useId();
  const descriptionId = useId();
  const errorId = useId();

  const filteredSuggestions = filterTagSuggestions(suggestions, draft, current, allowDuplicates);

  const commit = (raw: string) => {
    const next = addTagValue(current, raw, { maxTags, allowDuplicates });
    if (!next) return;
    if (!controlled) setUncontrolled(next);
    onValuesChange?.(next);
    setDraft("");
  };

  const remove = (index: number) => {
    if (disabled) return;
    const next = removeTagAt(current, index);
    if (!controlled) setUncontrolled(next);
    onValuesChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (event.key === "Enter" || event.key === ",") {
      if (draft.trim()) {
        event.preventDefault();
        commit(draft);
      }
    } else if (event.key === "Backspace" && !draft && current.length > 0) {
      event.preventDefault();
      remove(current.length - 1);
    }
  };

  const atLimit = maxTags !== undefined && current.length >= maxTags;
  const describedBy = error ? errorId : description ? descriptionId : undefined;

  return (
    <div
      {...rootAttributes(props)}
      data-size={size}
      data-invalid={error ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
      className={classes(rootPart("TagInput"), className)}
      style={style}
    >
      <label htmlFor={inputId} className={TAG_INPUT_PARTS.label}>
        {label}
      </label>
      <div className={TAG_INPUT_PARTS.box}>
        <div className={TAG_INPUT_PARTS.tags}>
          {current.map((tag, index) => (
            <span key={`${tag}-${index}`} title={formatRemoveTagLabel(removeLabel, tag)}>
              <Chip
                variant="standard"
                label={tag}
                iconStart={x}
                disabled={disabled}
                onPress={() => remove(index)}
              />
            </span>
          ))}
        </div>
        <input
          id={inputId}
          type="text"
          className={TAG_INPUT_PARTS.input}
          placeholder={current.length === 0 ? placeholder : undefined}
          value={draft}
          disabled={disabled || atLimit}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={onKeyDown}
        />
      </div>
      {focused && !disabled && !atLimit && filteredSuggestions.length > 0 && (
        <div role="listbox" aria-label={label} className={TAG_INPUT_PARTS.suggestions}>
          {filteredSuggestions.map((item) => (
            <button
              key={item}
              type="button"
              role="option"
              aria-selected={false}
              className={TAG_INPUT_PARTS.suggestion}
              onMouseDown={(event) => {
                event.preventDefault();
                commit(item);
              }}
            >
              {item}
            </button>
          ))}
        </div>
      )}
      {description && !error && (
        <p id={descriptionId} className={TAG_INPUT_PARTS.description}>
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className={TAG_INPUT_PARTS.error}>
          {error}
        </p>
      )}
    </div>
  );
}
