import { chevronDown } from "@acme/tokens/icons";
import {
  TOOL_CALL_PARTS,
  type ToolCallBaseProps,
  classes,
  formatToolDurationMs,
  isControlled,
  rootPart,
  toolCallStatusLabel,
} from "@acme/ui-core";
import { createSignal, createUniqueId, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { createPanel } from "./panel.ts";
import { type RootProps, rootAttributes } from "./root.ts";

export type { ToolCallStatus } from "@acme/ui-core";

export type ToolCallProps = ToolCallBaseProps &
  RootProps & {
    onOpenChange?: (open: boolean) => void;
  };

const ROOT = rootPart("ToolCall");

export function ToolCall(props: ToolCallProps) {
  const labels = useLabels();
  const [uncontrolledOpen, setUncontrolledOpen] = createSignal(props.defaultOpen ?? false);
  const open = () => (isControlled(props, "open") ? Boolean(props.open) : uncontrolledOpen());
  const triggerId = createUniqueId();
  const panelId = createUniqueId();

  const toggle = () => {
    const next = !open();
    if (!isControlled(props, "open")) setUncontrolledOpen(next);
    props.onOpenChange?.(next);
  };
  const panel = createPanel(open, () => {
    if (!open()) toggle();
  });

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-status={props.status}
      data-open={open() ? "true" : "false"}
    >
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- named by its status and the tool */}
      <button
        id={triggerId}
        type="button"
        class={TOOL_CALL_PARTS.trigger}
        aria-expanded={open() ? "true" : "false"}
        aria-controls={panelId}
        onClick={toggle}
      >
        <span class={TOOL_CALL_PARTS.header}>
          <span class={TOOL_CALL_PARTS.status}>{toolCallStatusLabel(props.status, labels())}</span>
          <span class={TOOL_CALL_PARTS.name}>{props.name}</span>
        </span>
        <span class={TOOL_CALL_PARTS.meta}>
          <Show when={props.durationMs !== undefined}>
            <span class={TOOL_CALL_PARTS.duration}>
              {formatToolDurationMs(props.durationMs ?? 0)}
            </span>
          </Show>
          <span class={TOOL_CALL_PARTS.chevron} aria-hidden="true">
            <Icon icon={chevronDown} size="sm" />
          </span>
        </span>
      </button>
      <div
        id={panelId}
        ref={panel.ref}
        hidden={panel.hidden}
        role="group"
        aria-labelledby={triggerId}
        aria-hidden={open() ? undefined : "true"}
        class={TOOL_CALL_PARTS.panel}
      >
        <Show when={props.input}>
          {(input) => (
            <div class={TOOL_CALL_PARTS.section}>
              <span class={TOOL_CALL_PARTS.sectionLabel}>{labels().toolInput}</span>
              <pre class={TOOL_CALL_PARTS.code}>{input()}</pre>
            </div>
          )}
        </Show>
        <Show when={props.output}>
          {(output) => (
            <div class={TOOL_CALL_PARTS.section}>
              <span class={TOOL_CALL_PARTS.sectionLabel}>{labels().toolOutput}</span>
              <pre class={TOOL_CALL_PARTS.code}>{output()}</pre>
            </div>
          )}
        </Show>
      </div>
    </div>
  );
}
