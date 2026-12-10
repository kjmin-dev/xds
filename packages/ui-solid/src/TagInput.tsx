import { x } from "@acme/tokens/icons";
import {
  addTagValue,
  classes,
  filterTagSuggestions,
  formatRemoveTagLabel,
  isControlled,
  removeTagAt,
  rootPart,
  TAG_INPUT_PARTS,
  type TagInputBaseProps,
} from "@acme/ui-core";
import { createSignal, createUniqueId, For, Show } from "solid-js";
import { Chip } from "./Chip.tsx";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { TagInputSize } from "@acme/ui-core";

export type TagInputProps = TagInputBaseProps &
  RootProps & {
    onValuesChange?: (values: string[]) => void;
  };

const ROOT = rootPart("TagInput");

export function TagInput(props: TagInputProps) {
  const defaults = useDefaults("TagInput");
  const labels = useLabels();
  const [uncontrolled, setUncontrolled] = createSignal<string[]>([...(props.defaultValues ?? [])]);
  const [draft, setDraft] = createSignal("");
  const [focused, setFocused] = createSignal(false);
  const inputId = createUniqueId();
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
    if (!next) return;
    if (!isControlled(props, "values")) setUncontrolled(next);
    props.onValuesChange?.(next);
    setDraft("");
  };

  const remove = (index: number) => {
    if (props.disabled) return;
    const next = removeTagAt(current(), index);
    if (!isControlled(props, "values")) setUncontrolled(next);
    props.onValuesChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (props.disabled) return;
    if (event.key === "Enter" || event.key === ",") {
      if (draft().trim()) {
        event.preventDefault();
        commit(draft());
      }
    } else if (event.key === "Backspace" && !draft() && current().length > 0) {
      event.preventDefault();
      remove(current().length - 1);
    }
  };

  return (
    <div
      {...rootAttributes(props)}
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
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onInput={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={onKeyDown}
        />
      </div>
      <Show when={focused() && !props.disabled && !atLimit() && filteredSuggestions().length > 0}>
        <div role="listbox" aria-label={props.label} class={TAG_INPUT_PARTS.suggestions}>
          <For each={filteredSuggestions()}>
            {(item) => (
              <button
                type="button"
                role="option"
                aria-selected="false"
                class={TAG_INPUT_PARTS.suggestion}
                onMouseDown={(event) => {
                  event.preventDefault();
                  commit(item);
                }}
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
