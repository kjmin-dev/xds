import {
  classes,
  rootAttributes,
  rootPart,
  TRACKER_PARTS,
  type TrackerBaseProps,
} from "@acme/ui-core";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { TrackerSegment, TrackerSize, TrackerTone } from "@acme/ui-core";

export type TrackerProps = TrackerBaseProps & RootProps;

/** Compact horizontal strip of status blocks showing uptime, health, or discrete interval states. */
export function Tracker(props: TrackerProps) {
  const defaults = useDefaults("Tracker");
  const { label, segments, className, style } = props;
  const size = props.size ?? defaults?.size ?? "md";

  return (
    <div
      {...rootAttributes(props)}
      role="group"
      aria-label={label}
      data-size={size}
      className={classes(rootPart("Tracker"), className)}
      style={style}
    >
      {segments.map((segment) => (
        <span
          key={segment.id}
          className={TRACKER_PARTS.segment}
          data-tone={segment.tone}
          title={segment.label}
          role={segment.label ? "img" : undefined}
          aria-label={segment.label || undefined}
        />
      ))}
    </div>
  );
}
