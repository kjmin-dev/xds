import { x } from "@acme/tokens/icons";
import {
  addTagValue,
  classes,
  filterTagSuggestions,
  formatRemoveTagLabel,
  isControlled,
  removeTagAt,
  revealTagSuggestion,
  tagInputAttributes,
  tagInputKey,
  tagSuggestionId,
  type TagSuggestionState,
  takeTypedComma,
  rootAttributes,
  rootPart,
  TAG_INPUT_PARTS,
  type TagInputBaseProps,
} from "@acme/ui-core";
import { type KeyboardEvent, useId, useRef, useState } from "react";
import { Chip } from "./Chip.tsx";
import { useFormReset } from "./controllable.ts";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { TagInputSize } from "@acme/ui-core";

export type TagInputProps = TagInputBaseProps &
  RootProps & {
    onValuesChange?: (values: string[]) => void;
  };

const CLOSED: TagSuggestionState = { open: false, active: -1 };
const OPEN: TagSuggestionState = { open: true, active: -1 };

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
    name,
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
  const rootRef = useRef<HTMLDivElement>(null);
  useFormReset(rootRef, controlled, () => setUncontrolled([...defaultValues]));
  const [draft, setDraft] = useState("");
  const [list, setList] = useState<TagSuggestionState>(CLOSED);
  const inputId = useId();
  const listId = useId();
  const descriptionId = useId();
  const errorId = useId();

  const filteredSuggestions = filterTagSuggestions(suggestions, draft, current, allowDuplicates);

  const commit = (raw: string) => {
    const next = addTagValue(current, raw, { maxTags, allowDuplicates });
    if (!next) return false;
    if (!controlled) setUncontrolled(next);
    onValuesChange?.(next);
    setDraft("");
    setList(OPEN);
    return true;
  };

  const addTyped = (text: string) => {
    setDraft(text);
    setList(OPEN);
    return commit(text);
  };

  const remove = (index: number) => {
    if (disabled) return;
    const next = removeTagAt(current, index);
    if (!controlled) setUncontrolled(next);
    onValuesChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const action = tagInputKey(event.nativeEvent, {
      draft,
      tags: current.length,
      matches: filteredSuggestions,
      state: list,
    });
    if (!action || disabled) return;
    event.preventDefault();
    if (action.type === "add") commit(action.tag);
    else if (action.type === "remove-last") remove(current.length - 1);
    else {
      setList(action.state);
      revealTagSuggestion(listId, action.state.active);
    }
  };

  const atLimit = maxTags !== undefined && current.length >= maxTags;
  const shown = list.open && !disabled && !atLimit ? filteredSuggestions : [];
  const describedBy = error ? errorId : description ? descriptionId : undefined;

  return (
    <div
      {...rootAttributes(props)}
      ref={rootRef}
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
          {...tagInputAttributes(listId, suggestions, shown, list.active)}
          onFocus={() => setList(OPEN)}
          onBlur={() => setList(CLOSED)}
          onChange={(event) => {
            const typed = event.nativeEvent as InputEvent;
            if (takeTypedComma(typed, event.currentTarget, addTyped)) return;
            setDraft(event.currentTarget.value);
            setList(OPEN);
          }}
          onCompositionEnd={(event) =>
            takeTypedComma(event.nativeEvent, event.currentTarget, addTyped)
          }
          onKeyDown={onKeyDown}
        />
      </div>
      {/* What a form submits: every tag, and nothing of the text that is not one yet. */}
      {name !== undefined &&
        current.map((tag, index) => (
          <input
            key={`${tag}-${index}`}
            type="hidden"
            name={name}
            value={tag}
            disabled={disabled}
          />
        ))}
      {shown.length > 0 && (
        <div id={listId} role="listbox" aria-label={label} className={TAG_INPUT_PARTS.suggestions}>
          {shown.map((item, index) => (
            <button
              key={item}
              type="button"
              id={tagSuggestionId(listId, index)}
              role="option"
              tabIndex={-1}
              aria-selected={index === list.active}
              data-active={index === list.active ? "true" : undefined}
              className={TAG_INPUT_PARTS.suggestion}
              // The focus stays in the field, for the next tag.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => commit(item)}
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
