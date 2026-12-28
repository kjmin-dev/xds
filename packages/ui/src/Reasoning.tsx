import { chevronDown, sparkles } from "@acme/tokens/icons";
import {
  REASONING_PARTS,
  type ReasoningBaseProps,
  classes,
  countSeconds,
  isControlled,
  reasoningDuration,
  reasoningStatusLabel,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useEffect, useId, useState } from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { usePanel } from "./panel.ts";
import type { RootProps } from "./root.ts";

export type { ReasoningStep, ReasoningStepStatus } from "@acme/ui-core";

export type ReasoningProps = ReasoningBaseProps &
  RootProps & {
    onOpenChange?: (open: boolean) => void;
  };

/** Collapsible chain-of-thought disclosure showing reasoning steps and elapsed duration. */
export function Reasoning(props: ReasoningProps) {
  const labels = useLabels();
  const {
    steps,
    title,
    summary,
    streaming = false,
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
  const resolvedTitle = title ?? labels.reasoning;

  const counts = streaming && durationMs === undefined;
  const [seconds, setSeconds] = useState<number>();
  useEffect(() => (counts ? countSeconds(setSeconds) : undefined), [counts]);
  const duration = reasoningDuration(durationMs, seconds);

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
      className={classes(rootPart("Reasoning"), className)}
      style={style}
      data-open={open ? "true" : "false"}
      data-streaming={streaming ? "true" : "false"}
    >
      <button
        id={triggerId}
        type="button"
        className={REASONING_PARTS.trigger}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <span className={REASONING_PARTS.header}>
          <span className={REASONING_PARTS.icon} aria-hidden="true">
            <Icon icon={sparkles} size="sm" />
          </span>
          <span className={REASONING_PARTS.title}>{resolvedTitle}</span>
          {summary && <span className={REASONING_PARTS.summary}>{summary}</span>}
        </span>
        {duration !== undefined && (
          // While it counts it is no news: the button's name would change every second.
          <span className={REASONING_PARTS.duration} aria-hidden={counts || undefined}>
            {duration}
          </span>
        )}
        <span className={REASONING_PARTS.chevron} aria-hidden="true">
          <Icon icon={chevronDown} size="sm" />
        </span>
      </button>
      <div
        id={panelId}
        ref={panelRef}
        hidden={hidden}
        role="group"
        aria-labelledby={triggerId}
        aria-hidden={open ? undefined : true}
        className={REASONING_PARTS.panel}
      >
        <ol className={REASONING_PARTS.list}>
          {steps.map(({ id, label, detail, status = "done" }) => (
            <li key={id} className={REASONING_PARTS.step} data-status={status}>
              <span className={REASONING_PARTS.stepDot} aria-hidden="true" />
              <span className={REASONING_PARTS.stepText}>
                <span className="sr-only">{reasoningStatusLabel(status, labels)} </span>
                {label}
                {detail && <span className={REASONING_PARTS.stepDetail}>{detail}</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
