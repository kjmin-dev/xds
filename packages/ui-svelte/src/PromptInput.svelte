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
    submitsPrompt,
  } from "@acme/ui-core";
  import { keepValue } from "./controlled.ts";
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
  const shownModel = $derived(model ?? models?.[0]?.value ?? "");
  const resolvedSubmit = $derived(submitLabel ?? labels().send);
  const resolvedStop = $derived(stopLabel ?? labels().stop);
  const resolvedAttach = $derived(attachLabel ?? labels().attach);

  function handleInput(event: Event & { currentTarget: HTMLTextAreaElement }) {
    const field = event.currentTarget;
    const { value: next, selectionStart: caret } = field;
    onChange?.(next);
    const match = detectPromptTrigger(next, caret);
    if (match) onTrigger?.(match.trigger, match.query);
    keepValue(field, () => value);
  }

  function handleKeyDown(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
    if (!submitsPrompt(event)) return;
    event.preventDefault();
    if (submittable) onSubmit?.(value);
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
          <span class={PROMPT_INPUT_PARTS.attachmentLabel}>{item.label}</span>
          {#if onRemoveAttachment}
            <button
              type="button"
              class={PROMPT_INPUT_PARTS.attachmentRemove}
              aria-label={formatRemoveAttachmentLabel(labels().removeItem, item.label)}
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
  <div class={PROMPT_INPUT_PARTS.field} data-text={value}>
    <textarea
      class={PROMPT_INPUT_PARTS.textarea}
      aria-label={label}
      {placeholder}
      {disabled}
      rows={2}
      {value}
      oninput={handleInput}
      onkeydown={handleKeyDown}></textarea>
  </div>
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
          aria-label={labels().model}
          {disabled}
          value={shownModel}
          onchange={(event) => {
            onModelChange?.(event.currentTarget.value);
            keepValue(event.currentTarget, () => shownModel);
          }}
        >
          {#each models as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      {/if}
    </div>
    <div class={PROMPT_INPUT_PARTS.trailing}>
      <!-- One button that is Send or Stop, so that it keeps the focus as a press turns it into the
        other. With nothing to send it only says that it is disabled: the native attribute would drop
        the focus as the prompt that was sent is cleared. -->
      <button
        type="button"
        class={streaming ? PROMPT_INPUT_PARTS.stop : PROMPT_INPUT_PARTS.submit}
        aria-label={streaming ? resolvedStop : resolvedSubmit}
        disabled={disabled && !streaming}
        aria-disabled={(!streaming && !submittable) || undefined}
        onclick={() => {
          if (streaming) onStop?.();
          else if (submittable) onSubmit?.(value);
        }}
      >
        <Icon icon={streaming ? square : send} size="sm" />
        <span>{streaming ? resolvedStop : resolvedSubmit}</span>
      </button>
    </div>
  </div>
</div>
