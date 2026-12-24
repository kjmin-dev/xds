import { paperclip, send, square, x } from "@acme/tokens/icons";
import {
  PROMPT_INPUT_PARTS,
  type PromptInputBaseProps,
  canSubmitPrompt,
  classes,
  detectPromptTrigger,
  formatRemoveAttachmentLabel,
  rootAttributes,
  rootPart,
  submitsPrompt,
} from "@acme/ui-core";
import type { ChangeEvent, KeyboardEvent } from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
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

/** Transport-agnostic chat composer with attachments, model selector, triggers, and submit/stop. */
export function PromptInput(props: PromptInputProps) {
  const labels = useLabels();
  const {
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
    className,
    style,
  } = props;
  const submittable = canSubmitPrompt(value, disabled, streaming);
  const resolvedSubmit = submitLabel ?? labels.send;
  const resolvedStop = stopLabel ?? labels.stop;
  const resolvedAttach = attachLabel ?? labels.attach;

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const next = event.currentTarget.value;
    onChange?.(next);
    if (onTrigger) {
      const match = detectPromptTrigger(next, event.currentTarget.selectionStart ?? next.length);
      if (match) onTrigger(match.trigger, match.query);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!submitsPrompt(event.nativeEvent)) return;
    event.preventDefault();
    if (submittable) onSubmit?.(value);
  };

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("PromptInput"), className)}
      style={style}
      data-disabled={disabled ? "true" : "false"}
      data-streaming={streaming ? "true" : "false"}
    >
      {attachments && attachments.length > 0 && (
        <div className={PROMPT_INPUT_PARTS.attachments}>
          {attachments.map((item) => (
            <span key={item.id} className={PROMPT_INPUT_PARTS.attachment}>
              <span className={PROMPT_INPUT_PARTS.attachmentLabel}>{item.label}</span>
              {onRemoveAttachment && (
                <button
                  type="button"
                  className={PROMPT_INPUT_PARTS.attachmentRemove}
                  aria-label={formatRemoveAttachmentLabel(labels.removeItem, item.label)}
                  disabled={disabled}
                  onClick={() => onRemoveAttachment(item.id)}
                >
                  <Icon icon={x} size="sm" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      <div className={PROMPT_INPUT_PARTS.field} data-text={value}>
        <textarea
          className={PROMPT_INPUT_PARTS.textarea}
          aria-label={label}
          placeholder={placeholder}
          disabled={disabled}
          rows={2}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
        />
      </div>
      <div className={PROMPT_INPUT_PARTS.toolbar}>
        <div className={PROMPT_INPUT_PARTS.leading}>
          {onAttach && (
            <button
              type="button"
              className={PROMPT_INPUT_PARTS.attach}
              aria-label={resolvedAttach}
              disabled={disabled}
              onClick={onAttach}
            >
              <Icon icon={paperclip} size="sm" />
            </button>
          )}
          {models && models.length > 0 && (
            <select
              className={PROMPT_INPUT_PARTS.model}
              aria-label={labels.model}
              disabled={disabled}
              value={model ?? models[0]?.value ?? ""}
              onChange={(event) => onModelChange?.(event.currentTarget.value)}
            >
              {models.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className={PROMPT_INPUT_PARTS.trailing}>
          {/* One button that is Send or Stop, so that it keeps the focus as a press turns it into
            the other. With nothing to send it only says that it is disabled: the native attribute
            would drop the focus as the prompt that was sent is cleared. */}
          <button
            type="button"
            className={streaming ? PROMPT_INPUT_PARTS.stop : PROMPT_INPUT_PARTS.submit}
            aria-label={streaming ? resolvedStop : resolvedSubmit}
            disabled={disabled && !streaming}
            aria-disabled={(!streaming && !submittable) || undefined}
            onClick={() => {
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
  );
}
