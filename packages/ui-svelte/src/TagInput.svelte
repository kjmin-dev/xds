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
    rootAttributes,
    rootPart,
    TAG_INPUT_PARTS,
  } from "@acme/ui-core";
  import { untrack } from "svelte";
  import Chip from "./Chip.svelte";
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
  let draft = $state("");
  let focused = $state(false);
  const baseId = $props.id();
  const inputId = `${baseId}-input`;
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
    if (!next) return;
    if (values === undefined) uncontrolled = next;
    onValuesChange?.(next);
    draft = "";
  }

  function remove(index: number) {
    if (disabled) return;
    const next = removeTagAt(current, index);
    if (values === undefined) uncontrolled = next;
    onValuesChange?.(next);
  }

  function onKeyDown(event: KeyboardEvent) {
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
  }
</script>

<div
  {...rootAttributes(rest)}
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
      onfocus={() => (focused = true)}
      onblur={() => (focused = false)}
      oninput={(event) => (draft = event.currentTarget.value)}
      onkeydown={onKeyDown}
    />
  </div>
  {#if focused && !disabled && !atLimit && filteredSuggestions.length > 0}
    <div role="listbox" aria-label={label} class={TAG_INPUT_PARTS.suggestions}>
      {#each filteredSuggestions as item (item)}
        <button
          type="button"
          role="option"
          aria-selected="false"
          class={TAG_INPUT_PARTS.suggestion}
          onmousedown={(event) => {
            event.preventDefault();
            commit(item);
          }}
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
