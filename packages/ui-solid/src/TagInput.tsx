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
  rootPart,
  TAG_INPUT_PARTS,
  type TagInputBaseProps,
} from "@acme/ui-core";
import { createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { Chip } from "./Chip.tsx";
import { resetWithForm } from "./controllable.ts";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { TagInputSize } from "@acme/ui-core";

export type TagInputProps = TagInputBaseProps &
  RootProps & {
    onValuesChange?: (values: string[]) => void;
  };

const ROOT = rootPart("TagInput");
const CLOSED: TagSuggestionState = { open: false, active: -1 };
const OPEN: TagSuggestionState = { open: true, active: -1 };

export function TagInput(props: TagInputProps) {
  const defaults = useDefaults("TagInput");
  const labels = useLabels();
  const [uncontrolled, setUncontrolled] = createSignal<string[]>([...(props.defaultValues ?? [])]);
  const [draft, setDraft] = createSignal("");
  const [list, setList] = createSignal<TagSuggestionState>(CLOSED);
  const inputId = createUniqueId();
  const listId = createUniqueId();
  const descriptionId = createUniqueId();
  const errorId = createUniqueId();

  const current = () => (isControlled(props, "values") ? (props.values ?? []) : uncontrolled());
  const size = () => props.size ?? defaults().size ?? "md";
  const removeLabel = () => props.removeLabel ?? labels().removeItem;
  const atLimit = () => props.maxTags !== undefined && current().length >= props.maxTags;
  const describedBy = () => (props.error ? errorId : props.description ? descriptionId : undefined);
  const filteredSuggestions = () =>
    filterTagSuggestions(props.suggestions, draft(), current(), props.allowDuplicates);

  const commit = (raw: string) => {
    const next = addTagValue(current(), raw, {
      maxTags: props.maxTags,
      allowDuplicates: props.allowDuplicates,
    });
    if (!next) return false;
    if (!isControlled(props, "values")) setUncontrolled(next);
    props.onValuesChange?.(next);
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
    if (props.disabled) return;
    const next = removeTagAt(current(), index);
    if (!isControlled(props, "values")) setUncontrolled(next);
    props.onValuesChange?.(next);
  };

  const shown = createMemo(() =>
    list().open && !props.disabled && !atLimit() ? filteredSuggestions() : [],
  );

  const onKeyDown = (event: KeyboardEvent) => {
    const action = tagInputKey(event, {
      draft: draft(),
      tags: current().length,
      matches: filteredSuggestions(),
      state: list(),
    });
    if (!action || props.disabled) return;
    event.preventDefault();
    if (action.type === "add") commit(action.tag);
    else if (action.type === "remove-last") remove(current().length - 1);
    else {
      setList(action.state);
      revealTagSuggestion(listId, action.state.active);
    }
  };

  let root: HTMLDivElement | undefined;
  resetWithForm(
    () => root,
    () => isControlled(props, "values"),
    () => setUncontrolled([...(props.defaultValues ?? [])]),
  );

  return (
    <div
      {...rootAttributes(props)}
      ref={(element) => (root = element)}
      data-size={size()}
      data-invalid={props.error ? "true" : undefined}
      data-disabled={props.disabled ? "true" : undefined}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <label for={inputId} class={TAG_INPUT_PARTS.label}>
        {props.label}
      </label>
      <div class={TAG_INPUT_PARTS.box}>
        <div class={TAG_INPUT_PARTS.tags}>
          <For each={current()}>
            {(tag, index) => (
              <span title={formatRemoveTagLabel(removeLabel(), tag)}>
                <Chip
                  variant="standard"
                  label={tag}
                  iconStart={x}
                  disabled={props.disabled}
                  onPress={() => remove(index())}
                />
              </span>
            )}
          </For>
        </div>
        <input
          id={inputId}
          type="text"
          class={TAG_INPUT_PARTS.input}
          placeholder={current().length === 0 ? props.placeholder : undefined}
          value={draft()}
          disabled={props.disabled || atLimit()}
          aria-invalid={props.error ? "true" : undefined}
          aria-describedby={describedBy()}
          {...tagInputAttributes(listId, props.suggestions, shown(), list().active)}
          onFocus={() => setList(OPEN)}
          onBlur={() => setList(CLOSED)}
          onInput={(event) => {
            if (takeTypedComma(event, event.currentTarget, addTyped)) return;
            setDraft(event.currentTarget.value);
            setList(OPEN);
          }}
          onCompositionEnd={(event) => {
            takeTypedComma(event, event.currentTarget, addTyped);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {/* What a form submits: every tag, and nothing of the text that is not one yet. */}
      <Show when={props.name !== undefined}>
        <For each={current()}>
          {(tag) => <input type="hidden" name={props.name} value={tag} disabled={props.disabled} />}
        </For>
      </Show>
      <Show when={shown().length > 0}>
        <div
          id={listId}
          role="listbox"
          aria-label={props.label}
          class={TAG_INPUT_PARTS.suggestions}
        >
          <For each={shown()}>
            {(item, index) => (
              <button
                type="button"
                id={tagSuggestionId(listId, index())}
                role="option"
                tabindex={-1}
                aria-selected={index() === list().active ? "true" : "false"}
                data-active={index() === list().active ? "true" : undefined}
                class={TAG_INPUT_PARTS.suggestion}
                // The focus stays in the field, for the next tag.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => commit(item)}
              >
                {item}
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.description && !props.error}>
        <p id={descriptionId} class={TAG_INPUT_PARTS.description}>
          {props.description}
        </p>
      </Show>
      <Show when={props.error}>
        <p id={errorId} role="alert" class={TAG_INPUT_PARTS.error}>
          {props.error}
        </p>
      </Show>
    </div>
  );
}
