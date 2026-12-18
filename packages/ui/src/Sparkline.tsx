import {
  classes,
  rootAttributes,
  rootPart,
  SPARKLINE_PARTS,
  type SparklineBaseProps,
  sparklineBars,
  sparklinePoints,
} from "@acme/ui-core";
import type { RootProps } from "./root.ts";

export type { SparklineTone, SparklineVariant } from "@acme/ui-core";

export type SparklineProps = SparklineBaseProps & RootProps;

/** Renders an inline compact trend line or mini bar chart without axes or legends. */
export function Sparkline(props: SparklineProps) {
  const {
    data,
    label,
    variant = "line",
    tone = "accent",
    width = 96,
    height = 28,
    className,
    style,
  } = props;

  return (
    <svg
      {...rootAttributes(props)}
      role="img"
      aria-label={label}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={classes(
        rootPart("Sparkline"),
        SPARKLINE_PARTS.root,
        `${SPARKLINE_PARTS.root}--${tone}`,
        className,
      )}
      style={style}
    >
      {variant === "bar" ? (
        sparklineBars(data, width, height).map((bar, index) => (
          <rect
            key={index}
            x={bar.x}
            y={bar.y}
            width={bar.width}
            height={bar.height}
            rx={1}
            className={SPARKLINE_PARTS.bar}
          />
        ))
      ) : (
        <polyline points={sparklinePoints(data, width, height)} className={SPARKLINE_PARTS.line} />
      )}
    </svg>
  );
}
