/** ProgressBar's props in every framework. */
export type ProgressBarBaseProps = {
  /**
   * How far along, from 0 to 1. Values outside are clamped. Without it the work is of unknown
   * length: a part of the bar goes across it, and a screen reader hears no percentage.
   */
  value?: number | undefined;
  /** Says what is progressing; a screen reader reads it with the percentage. */
  label: string;
};

/** The whole percentage a value from 0 to 1 stands for, clamped to 0 to 100. */
export function progressPercent(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * 100);
}

/**
 * The track. It has the progress bar role and holds the fill. Forced colors fill it in the page's
 * color, so it takes an edge in the text's.
 */
export const progressBarClass =
  "h-acme-progress w-full overflow-hidden rounded-full bg-acme-progress-track forced-colors:border forced-colors:border-[CanvasText]";

const FILL = "h-full rounded-full bg-acme-progress-fill forced-colors:bg-[Highlight]";

/**
 * What the bar says of its value, for assistive technology and in its fill: the system's highlight
 * in forced colors. A bar of unknown length has no value; where the person asks for less motion,
 * nothing goes across it and its fill is paler.
 */
export function progressBarState(value: number | undefined): {
  percent: number | undefined;
  fill: string;
  width: string | undefined;
} {
  if (value === undefined) {
    return {
      percent: undefined,
      fill: `${FILL} w-2/5 animate-[acme-progress-pass_var(--acme-motion-duration-pulse)_var(--acme-motion-easing-standard)_infinite] rtl:[animation-direction:reverse] motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-50`,
      width: undefined,
    };
  }
  const percent = progressPercent(value);
  return {
    percent,
    fill: `${FILL} transition-[width] duration-(--acme-motion-duration-normal) motion-reduce:transition-none`,
    width: `${percent}%`,
  };
}
