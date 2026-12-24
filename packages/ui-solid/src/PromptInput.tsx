import { paperclip, send, square, x } from "@acme/tokens/icons";
import {
  PROMPT_INPUT_PARTS,
  type PromptInputBaseProps,
  canSubmitPrompt,
  classes,
  detectPromptTrigger,
  formatRemoveAttachmentLabel,
  rootPart,
  submitsPrompt,
} from "@acme/ui-core";
import { For, Show } from "solid-js";
import { keepValue } from "./controlled.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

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

const ROOT = rootPart("PromptInput");

export function PromptInput(props: PromptInputProps) {
  const labels = useLabels();
  const submittable = () => canSubmitPrompt(props.value, props.disabled, props.streaming);
  const model = () => props.model ?? props.models?.[0]?.value ?? "";
  const resolvedSubmit = () => props.submitLabel ?? labels().send;
  const resolvedStop = () => props.stopLabel ?? labels().stop;
  const resolvedAttach = () => props.attachLabel ?? labels().attach;

  const handleInput = (event: InputEvent & { currentTarget: HTMLTextAreaElement }) => {
    const field = event.currentTarget;
    const { value: next, selectionStart: caret } = field;
    props.onChange?.(next);
    const match = detectPromptTrigger(next, caret);
    if (match) props.onTrigger?.(match.trigger, match.query);
    keepValue(field, () => props.value);
  };

  const handleKeyDown = (event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) => {
    if (!submitsPrompt(event)) return;
    event.preventDefault();
    if (submittable()) props.onSubmit?.(props.value);
  };

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-disabled={props.disabled ? "true" : "false"}
      data-streaming={props.streaming ? "true" : "false"}
    >
      <Show when={props.attachments && props.attachments.length > 0}>
        <div class={PROMPT_INPUT_PARTS.attachments}>
          <For each={props.attachments}>
            {(item) => (
              <span class={PROMPT_INPUT_PARTS.attachment}>
                <span class={PROMPT_INPUT_PARTS.attachmentLabel}>{item.label}</span>
                <Show when={props.onRemoveAttachment}>
                  <button
                    type="button"
                    class={PROMPT_INPUT_PARTS.attachmentRemove}
                    aria-label={formatRemoveAttachmentLabel(labels().removeItem, item.label)}
                    disabled={props.disabled}
                    onClick={() => props.onRemoveAttachment?.(item.id)}
                  >
                    <Icon icon={x} size="sm" />
                  </button>
                </Show>
              </span>
            )}
          </For>
        </div>
      </Show>
      <div class={PROMPT_INPUT_PARTS.field} data-text={props.value}>
        <textarea
          class={PROMPT_INPUT_PARTS.textarea}
          aria-label={props.label}
          placeholder={props.placeholder}
          disabled={props.disabled}
          rows={2}
          value={props.value}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
        />
      </div>
      <div class={PROMPT_INPUT_PARTS.toolbar}>
        <div class={PROMPT_INPUT_PARTS.leading}>
          <Show when={props.onAttach}>
            <button
              type="button"
              class={PROMPT_INPUT_PARTS.attach}
              aria-label={resolvedAttach()}
              disabled={props.disabled}
              onClick={() => props.onAttach?.()}
            >
              <Icon icon={paperclip} size="sm" />
            </button>
          </Show>
          <Show when={props.models && props.models.length > 0}>
            <select
              class={PROMPT_INPUT_PARTS.model}
              aria-label={labels().model}
              disabled={props.disabled}
              value={model()}
              onChange={(event) => {
                props.onModelChange?.(event.currentTarget.value);
                keepValue(event.currentTarget, model);
              }}
            >
              <For each={props.models}>
                {(option) => <option value={option.value}>{option.label}</option>}
              </For>
            </select>
          </Show>
        </div>
        <div class={PROMPT_INPUT_PARTS.trailing}>
          {/* One button that is Send or Stop, so that it keeps the focus as a press turns it into
            the other. With nothing to send it only says that it is disabled: the native attribute
            would drop the focus as the prompt that was sent is cleared. */}
          <button
            type="button"
            class={props.streaming ? PROMPT_INPUT_PARTS.stop : PROMPT_INPUT_PARTS.submit}
            aria-label={props.streaming ? resolvedStop() : resolvedSubmit()}
            disabled={props.disabled && !props.streaming}
            aria-disabled={!props.streaming && !submittable() ? "true" : undefined}
            onClick={() => {
              if (props.streaming) props.onStop?.();
              else if (submittable()) props.onSubmit?.(props.value);
            }}
          >
            <Icon icon={props.streaming ? square : send} size="sm" />
            <span>{props.streaming ? resolvedStop() : resolvedSubmit()}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
