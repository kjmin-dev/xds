import {
  classes,
  rootPart,
  STATUS_DOT_PARTS,
  type StatusDotBaseProps,
  statusDotClass,
} from "@acme/ui-core";
import { Show } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type { StatusDotSize, StatusDotTone } from "@acme/ui-core";

export type StatusDotProps = StatusDotBaseProps & RootProps;

const ROOT = rootPart("StatusDot");

/** Compact semantic status indicator dot with optional pulse animation and label. */
export function StatusDot(props: StatusDotProps) {
  return (
    <span
      {...rootAttributes(props)}
      class={classes(ROOT, STATUS_DOT_PARTS.root, props.class)}
      style={props.style}
    >
      <span
        class={statusDotClass({ tone: props.tone, size: props.size, pulse: props.pulse })}
        aria-hidden={props.label ? "true" : undefined}
      />
      <Show when={props.label}>
        <span class={STATUS_DOT_PARTS.label}>{props.label}</span>
      </Show>
    </span>
  );
}
