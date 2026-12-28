<script module lang="ts">
  import type { TagInputBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { TagInputSize } from "@acme/ui-core";

  export type TagInputProps = TagInputBaseProps &
    RootProps & {
      onValuesChange?: (values: string[]) => void;
    };
</script>

<script lang="ts">
  import { x } from "@acme/tokens/icons";
  import {
    addTagValue,
    classes,
    filterTagSuggestions,
    formatRemoveTagLabel,
    removeTagAt,
    revealTagSuggestion,
    rootAttributes,
    rootPart,
    TAG_INPUT_PARTS,
    tagInputAttributes,
    tagInputKey,
    tagSuggestionId,
    takeTypedComma,
    type TagSuggestionState,
  } from "@acme/ui-core";
  import { untrack } from "svelte";
  import Chip from "./Chip.svelte";
  import { followFormReset } from "./controllable.svelte.ts";
  import { useDefaults } from "./defaults.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";

  let {
    label,
    values,
    defaultValues = [],
    suggestions,
    placeholder,
    description,
    error,
    maxTags,
    allowDuplicates = false,
    name,
    disabled = false,
    size,
    removeLabel,
    onValuesChange,
    class: className,
    style,
    ...rest
  }: TagInputProps = $props();

  const defaults = useDefaults("TagInput");
  const labels = useLabels();
  let uncontrolled = $state<string[]>(untrack(() => [...defaultValues]));
  let root = $state<HTMLDivElement>();
  followFormReset(() => root, {
    get controlled() {
      return values !== undefined;
    },
    reset: () => (uncontrolled = [...defaultValues]),
  });
  let draft = $state("");
  const CLOSED: TagSuggestionState = { open: false, active: -1 };
  const OPEN: TagSuggestionState = { open: true, active: -1 };
  let list = $state.raw<TagSuggestionState>(CLOSED);
  const baseId = $props.id();
  const inputId = `${baseId}-input`;
  const listId = `${baseId}-list`;
  const descriptionId = `${baseId}-desc`;
  const errorId = `${baseId}-err`;

  const current = $derived(values !== undefined ? values : uncontrolled);
  const effectiveSize = $derived(size ?? defaults().size ?? "md");
  const effectiveRemoveLabel = $derived(removeLabel ?? labels().removeItem);
  const atLimit = $derived(maxTags !== undefined && current.length >= maxTags);
  const describedBy = $derived(error ? errorId : description ? descriptionId : undefined);
  const filteredSuggestions = $derived(
    filterTagSuggestions(suggestions, draft, current, allowDuplicates),
  );

  function commit(raw: string) {
    const next = addTagValue(current, raw, { maxTags, allowDuplicates });
    if (!next) return false;
    if (values === undefined) uncontrolled = next;
    onValuesChange?.(next);
    draft = "";
    list = OPEN;
    return true;
  }

  function addTyped(text: string) {
    draft = text;
    list = OPEN;
    return commit(text);
  }

  function remove(index: number) {
    if (disabled) return;
    const next = removeTagAt(current, index);
    if (values === undefined) uncontrolled = next;
    onValuesChange?.(next);
  }

  const shown = $derived(list.open && !disabled && !atLimit ? filteredSuggestions : []);

  function onKeyDown(event: KeyboardEvent) {
    const action = tagInputKey(event, {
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
      list = action.state;
      revealTagSuggestion(listId, action.state.active);
    }
  }
</script>

<div
  {...rootAttributes(rest)}
  bind:this={root}
  data-size={effectiveSize}
  data-invalid={error ? "true" : undefined}
  data-disabled={disabled ? "true" : undefined}
  class={classes(rootPart("TagInput"), className)}
  {style}
>
  <label for={inputId} class={TAG_INPUT_PARTS.label}>{label}</label>
  <div class={TAG_INPUT_PARTS.box}>
    <div class={TAG_INPUT_PARTS.tags}>
      {#each current as tag, index (`${tag}-${index}`)}
        <span title={formatRemoveTagLabel(effectiveRemoveLabel, tag)}>
          <Chip
            variant="standard"
            label={tag}
            iconStart={x}
            {disabled}
            onPress={() => remove(index)}
          />
        </span>
      {/each}
    </div>
    <input
      id={inputId}
      type="text"
      class={TAG_INPUT_PARTS.input}
      placeholder={current.length === 0 ? placeholder : undefined}
      value={draft}
      disabled={disabled || atLimit}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      {...tagInputAttributes(listId, suggestions, shown, list.active)}
      onfocus={() => (list = OPEN)}
      onblur={() => (list = CLOSED)}
      oninput={(event) => {
        if (takeTypedComma(event as unknown as InputEvent, event.currentTarget, addTyped)) return;
        draft = event.currentTarget.value;
        list = OPEN;
      }}
      oncompositionend={(event) => takeTypedComma(event, event.currentTarget, addTyped)}
      onkeydown={onKeyDown}
    />
  </div>
  <!-- What a form submits: every tag, and nothing of the text that is not one yet. -->
  {#if name !== undefined}
    {#each current as tag, index (`${tag}-${index}`)}
      <input type="hidden" {name} value={tag} {disabled} />
    {/each}
  {/if}
  {#if shown.length > 0}
    <div id={listId} role="listbox" aria-label={label} class={TAG_INPUT_PARTS.suggestions}>
      {#each shown as item, index (item)}
        <button
          type="button"
          id={tagSuggestionId(listId, index)}
          role="option"
          tabindex="-1"
          aria-selected={index === list.active}
          data-active={index === list.active ? "true" : undefined}
          class={TAG_INPUT_PARTS.suggestion}
          onmousedown={(event) => event.preventDefault()}
          onclick={() => commit(item)}
        >
          {item}
        </button>
      {/each}
    </div>
  {/if}
  {#if description && !error}
    <p id={descriptionId} class={TAG_INPUT_PARTS.description}>{description}</p>
  {/if}
  {#if error}
    <p id={errorId} role="alert" class={TAG_INPUT_PARTS.error}>{error}</p>
  {/if}
</div>
