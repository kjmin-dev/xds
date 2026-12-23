import { PromptInput } from "@acme/ui";
import { items, report, send, type View } from "./helpers.tsx";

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
    onChange={report(props.setValue, props.onChange)}
    onSubmit={send(props.onSubmit)}
    onStop={send(props.onStop)}
    onModelChange={report(props.setModel, props.onModelChange)}
    onAttach={send(props.onAttach)}
    onRemoveAttachment={
      props.onRemoveAttachment &&
      ((id) =>
        report(
          props.setAttachments,
          props.onRemoveAttachment,
        )(items(props.attachments).filter((a, i) => (a.id ?? String(i)) !== id)))
    }
    onTrigger={(trigger, query) =>
      report(props.setTyping, props.onTrigger)({ trigger: trigger as "@" | "/", query })
    }
  />
);
