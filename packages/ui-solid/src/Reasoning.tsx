import { chevronDown, sparkles } from "@acme/tokens/icons";
import {
  REASONING_PARTS,
  type ReasoningBaseProps,
  classes,
  countSeconds,
  isControlled,
  reasoningDuration,
  reasoningStatusLabel,
  rootPart,
} from "@acme/ui-core";
import { createEffect, createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { createPanel } from "./panel.ts";
import { type RootProps, rootAttributes } from "./root.ts";

export type { ReasoningStep, ReasoningStepStatus } from "@acme/ui-core";

export type ReasoningProps = ReasoningBaseProps &
  RootProps & {
    onOpenChange?: (open: boolean) => void;
  };

const ROOT = rootPart("Reasoning");

export function Reasoning(props: ReasoningProps) {
  const labels = useLabels();
  const [uncontrolledOpen, setUncontrolledOpen] = createSignal(props.defaultOpen ?? false);
  const open = () => (isControlled(props, "open") ? Boolean(props.open) : uncontrolledOpen());
  const counts = createMemo(() => Boolean(props.streaming) && props.durationMs === undefined);
  const [seconds, setSeconds] = createSignal<number>();
  createEffect(counts, (isCounting) => (isCounting ? countSeconds(setSeconds) : undefined));
  const duration = () => reasoningDuration(props.durationMs, seconds());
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
      data-open={open() ? "true" : "false"}
      data-streaming={props.streaming ? "true" : "false"}
    >
      <button
        id={triggerId}
        type="button"
        class={REASONING_PARTS.trigger}
        aria-expanded={open() ? "true" : "false"}
        aria-controls={panelId}
        onClick={toggle}
      >
        <span class={REASONING_PARTS.header}>
          <span class={REASONING_PARTS.icon} aria-hidden="true">
            <Icon icon={sparkles} size="sm" />
          </span>
          <span class={REASONING_PARTS.title}>{props.title ?? labels().reasoning}</span>
          <Show when={props.summary}>
            {(summary) => <span class={REASONING_PARTS.summary}>{summary()}</span>}
          </Show>
        </span>
        <Show when={duration() !== undefined}>
          {/* While it counts it is no news: the button's name would change every second. */}
          <span class={REASONING_PARTS.duration} aria-hidden={counts() ? "true" : undefined}>
            {duration()}
          </span>
        </Show>
        <span class={REASONING_PARTS.chevron} aria-hidden="true">
          <Icon icon={chevronDown} size="sm" />
        </span>
      </button>
      <div
        id={panelId}
        ref={panel.ref}
        hidden={panel.hidden}
        role="group"
        aria-labelledby={triggerId}
        aria-hidden={open() ? undefined : "true"}
        class={REASONING_PARTS.panel}
      >
        <ol class={REASONING_PARTS.list}>
          <For each={props.steps}>
            {(step) => (
              <li class={REASONING_PARTS.step} data-status={step.status ?? "done"}>
                <span class={REASONING_PARTS.stepDot} aria-hidden="true" />
                <span class={REASONING_PARTS.stepText}>
                  <span class="sr-only">
                    {reasoningStatusLabel(step.status ?? "done", labels())}{" "}
                  </span>
                  {step.label}
                  <Show when={step.detail}>
                    {(detail) => <span class={REASONING_PARTS.stepDetail}>{detail()}</span>}
                  </Show>
                </span>
              </li>
            )}
          </For>
        </ol>
      </div>
    </div>
  );
}
