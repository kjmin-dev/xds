import { chevronDown } from "@acme/tokens/icons";
import {
  TOOL_CALL_PARTS,
  type ToolCallBaseProps,
  classes,
  formatToolDurationMs,
  isControlled,
  rootAttributes,
  rootPart,
  toolCallStatusLabel,
} from "@acme/ui-core";
import { useId, useState } from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { usePanel } from "./panel.ts";
import type { RootProps } from "./root.ts";

export type { ToolCallStatus } from "@acme/ui-core";

export type ToolCallProps = ToolCallBaseProps &
  RootProps & {
    onOpenChange?: (open: boolean) => void;
  };

/** Collapsible execution trace card showing tool name, status, duration, input, and output. */
export function ToolCall(props: ToolCallProps) {
  const labels = useLabels();
  const {
    name,
    status,
    input,
    output,
    durationMs,
    defaultOpen = false,
    onOpenChange,
    className,
    style,
  } = props;
  const controlled = isControlled(props, "open");
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const open = controlled ? Boolean(props.open) : uncontrolledOpen;
  const triggerId = useId();
  const panelId = useId();

  const toggle = () => {
    const next = !open;
    if (!controlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  const { panelRef, hidden } = usePanel(open, () => {
    if (!open) toggle();
  });

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("ToolCall"), className)}
      style={style}
      data-status={status}
      data-open={open ? "true" : "false"}
    >
      <button
        id={triggerId}
        type="button"
        className={TOOL_CALL_PARTS.trigger}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <span className={TOOL_CALL_PARTS.header}>
          <span className={TOOL_CALL_PARTS.status}>{toolCallStatusLabel(status, labels)}</span>
          <span className={TOOL_CALL_PARTS.name}>{name}</span>
        </span>
        <span className={TOOL_CALL_PARTS.meta}>
          {durationMs !== undefined && (
            <span className={TOOL_CALL_PARTS.duration}>{formatToolDurationMs(durationMs)}</span>
          )}
          <span className={TOOL_CALL_PARTS.chevron} aria-hidden="true">
            <Icon icon={chevronDown} size="sm" />
          </span>
        </span>
      </button>
      <div
        id={panelId}
        ref={panelRef}
        hidden={hidden}
        role="group"
        aria-labelledby={triggerId}
        aria-hidden={open ? undefined : true}
        className={TOOL_CALL_PARTS.panel}
      >
        {input && (
          <div className={TOOL_CALL_PARTS.section}>
            <span className={TOOL_CALL_PARTS.sectionLabel}>{labels.toolInput}</span>
            <pre className={TOOL_CALL_PARTS.code}>{input}</pre>
          </div>
        )}
        {output && (
          <div className={TOOL_CALL_PARTS.section}>
            <span className={TOOL_CALL_PARTS.sectionLabel}>{labels.toolOutput}</span>
            <pre className={TOOL_CALL_PARTS.code}>{output}</pre>
          </div>
        )}
      </div>
    </div>
  );
}
