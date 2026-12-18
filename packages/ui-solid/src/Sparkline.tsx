import {
  classes,
  rootPart,
  SPARKLINE_PARTS,
  type SparklineBaseProps,
  sparklineBars,
  sparklinePoints,
} from "@acme/ui-core";
import { For, Show } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type { SparklineTone, SparklineVariant } from "@acme/ui-core";

export type SparklineProps = SparklineBaseProps & RootProps;

const ROOT = rootPart("Sparkline");

/** Renders an inline compact trend line or mini bar chart without axes or legends. */
export function Sparkline(props: SparklineProps) {
  const width = () => props.width ?? 96;
  const height = () => props.height ?? 28;
  const tone = () => props.tone ?? "accent";
  const variant = () => props.variant ?? "line";

  return (
    <svg
      {...rootAttributes(props)}
      role="img"
      aria-label={props.label}
      width={width()}
      height={height()}
      viewBox={`0 0 ${width()} ${height()}`}
      class={classes(ROOT, SPARKLINE_PARTS.root, `${SPARKLINE_PARTS.root}--${tone()}`, props.class)}
      style={props.style}
    >
      <Show
        when={variant() === "bar"}
        fallback={
          <polyline
            points={sparklinePoints(props.data, width(), height())}
            class={SPARKLINE_PARTS.line}
          />
        }
      >
        <For each={sparklineBars(props.data, width(), height())}>
          {(bar) => (
            <rect
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              rx={1}
              class={SPARKLINE_PARTS.bar}
            />
          )}
        </For>
      </Show>
    </svg>
  );
}
