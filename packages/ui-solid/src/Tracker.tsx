import {
  classes,
  rootAttributes,
  rootPart,
  TRACKER_PARTS,
  type TrackerBaseProps,
} from "@acme/ui-core";
import { For } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { TrackerSegment, TrackerSize, TrackerTone } from "@acme/ui-core";

export type TrackerProps = TrackerBaseProps & RootProps;

/** Compact horizontal strip of status blocks showing uptime, health, or discrete interval states. */
export function Tracker(props: TrackerProps) {
  const defaults = useDefaults("Tracker");
  const size = () => props.size ?? defaults()?.size ?? "md";

  return (
    <div
      {...rootAttributes(props)}
      role="group"
      aria-label={props.label}
      data-size={size()}
      class={classes(rootPart("Tracker"), props.class)}
      style={props.style}
    >
      <For each={props.segments}>
        {(segment) => (
          <span
            class={TRACKER_PARTS.segment}
            data-tone={segment.tone}
            title={segment.label}
            role={segment.label ? "img" : undefined}
            aria-label={segment.label || undefined}
          />
        )}
      </For>
    </div>
  );
}
