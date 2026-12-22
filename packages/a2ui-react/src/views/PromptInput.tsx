import { PromptInput } from "@acme/ui";
import { items, send, type View } from "./helpers.tsx";

export const view: View<"PromptInput"> = ({ props }) => (
  <PromptInput
    label={props.label ?? ""}
    value={props.value ?? ""}
    placeholder={props.placeholder}
    disabled={props.disabled}
    streaming={props.streaming}
    models={
      props.models
        ? items(props.models).map((m, i) => ({
            value: m.value ?? String(i),
            label: m.label ?? "",
          }))
        : undefined
    }
    model={props.model}
    attachments={
      props.attachments
        ? items(props.attachments).map((a, i) => ({
            id: a.id ?? String(i),
            label: a.label ?? "",
          }))
        : undefined
    }
    submitLabel={props.submitLabel}
    stopLabel={props.stopLabel}
    attachLabel={props.attachLabel}
    onChange={(next) => {
      props.setValue(next);
      void props.onChange?.();
    }}
    onSubmit={props.onSubmit ? () => void props.onSubmit?.() : undefined}
    onStop={send(props.onStop)}
    onModelChange={(next) => {
      props.setModel(next);
      void props.onModelChange?.();
    }}
    onAttach={send(props.onAttach)}
    onRemoveAttachment={
      props.onRemoveAttachment ? () => void props.onRemoveAttachment?.() : undefined
    }
    onTrigger={props.onTrigger ? () => void props.onTrigger?.() : undefined}
  />
);
