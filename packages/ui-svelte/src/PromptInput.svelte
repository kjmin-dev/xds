<script module lang="ts">
  import type { PromptInputBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { PromptAttachment, PromptOption, PromptTriggerMatch } from "@acme/ui-core";

  export type PromptInputProps = PromptInputBaseProps &
    RootProps & {
      onChange?: (value: string) => void;
      onSubmit?: (value: string) => void;
      onStop?: () => void;
      onModelChange?: (model: string) => void;
      onAttach?: () => void;
      onRemoveAttachment?: (id: string) => void;
      onTrigger?: (trigger: string, query: string) => void;
    };
</script>

<script lang="ts">
  import { paperclip, send, square, x } from "@acme/tokens/icons";
  import {
    PROMPT_INPUT_PARTS,
    canSubmitPrompt,
    classes,
    detectPromptTrigger,
    formatRemoveAttachmentLabel,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";

  let {
    label,
    value,
    placeholder,
    disabled = false,
    streaming = false,
    models,
    model,
    attachments,
    submitLabel,
    stopLabel,
    attachLabel,
    onChange,
    onSubmit,
    onStop,
    onModelChange,
    onAttach,
    onRemoveAttachment,
    onTrigger,
    class: className,
    style,
    ...rest
  }: PromptInputProps = $props();

  const labels = useLabels();
  const submittable = $derived(canSubmitPrompt(value, disabled, streaming));
  const resolvedSubmit = $derived(submitLabel ?? labels().send);
  const resolvedStop = $derived(stopLabel ?? labels().stop);
  const resolvedAttach = $derived(attachLabel ?? labels().attach);

  function handleInput(event: Event & { currentTarget: HTMLTextAreaElement }) {
    const next = event.currentTarget.value;
    onChange?.(next);
    if (onTrigger) {
      const match = detectPromptTrigger(next, event.currentTarget.selectionStart ?? next.length);
      if (match) onTrigger(match.trigger, match.query);
    }
  }

  function handleKeyDown(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (submittable) onSubmit?.(value);
    }
  }
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("PromptInput"), className)}
  {style}
  data-disabled={disabled ? "true" : "false"}
  data-streaming={streaming ? "true" : "false"}
>
  {#if attachments && attachments.length > 0}
    <div class={PROMPT_INPUT_PARTS.attachments}>
      {#each attachments as item (item.id)}
        <span class={PROMPT_INPUT_PARTS.attachment}>
          <span class={PROMPT_INPUT_PARTS.attachmentName}>{item.name}</span>
          {#if onRemoveAttachment}
            <button
              type="button"
              class={PROMPT_INPUT_PARTS.attachmentRemove}
              aria-label={formatRemoveAttachmentLabel(labels().removeItem, item.name)}
              {disabled}
              onclick={() => onRemoveAttachment(item.id)}
            >
              <Icon icon={x} size="sm" />
            </button>
          {/if}
        </span>
      {/each}
    </div>
  {/if}
  <textarea
    class={PROMPT_INPUT_PARTS.textarea}
    aria-label={label}
    {placeholder}
    {disabled}
    rows={2}
    {value}
    oninput={handleInput}
    onkeydown={handleKeyDown}></textarea>
  <div class={PROMPT_INPUT_PARTS.toolbar}>
    <div class={PROMPT_INPUT_PARTS.leading}>
      {#if onAttach}
        <button
          type="button"
          class={PROMPT_INPUT_PARTS.attach}
          aria-label={resolvedAttach}
          {disabled}
          onclick={() => onAttach()}
        >
          <Icon icon={paperclip} size="sm" />
        </button>
      {/if}
      {#if models && models.length > 0}
        <select
          class={PROMPT_INPUT_PARTS.model}
          aria-label="Model"
          {disabled}
          value={model ?? models[0]?.value ?? ""}
          onchange={(event) => onModelChange?.(event.currentTarget.value)}
        >
          {#each models as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      {/if}
    </div>
    <div class={PROMPT_INPUT_PARTS.trailing}>
      {#if streaming}
        <button
          type="button"
          class={PROMPT_INPUT_PARTS.stop}
          aria-label={resolvedStop}
          onclick={() => onStop?.()}
        >
          <Icon icon={square} size="sm" />
          <span>{resolvedStop}</span>
        </button>
      {:else}
        <button
          type="button"
          class={PROMPT_INPUT_PARTS.submit}
          aria-label={resolvedSubmit}
          disabled={!submittable}
          onclick={() => onSubmit?.(value)}
        >
          <Icon icon={send} size="sm" />
          <span>{resolvedSubmit}</span>
        </button>
      {/if}
    </div>
  </div>
</div>
