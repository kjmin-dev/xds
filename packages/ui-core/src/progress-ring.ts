import type * as progress from "@zag-js/progress";

export type ProgressRingSize = "sm" | "md" | "lg";

/** ProgressRing's props in every framework. */
export type ProgressRingBaseProps = {
  /** How far along, from 0 to 1. Values outside are clamped. */
  value: number;
  /** Says what is progressing; a screen reader reads it with the percentage. */
  label: string;
  /** Ring diameter token (`sm` 24px, `md` 48px, `lg` 64px). Takes `Defaults` when unset. */
  size?: ProgressRingSize;
  /** Shows the rounded percentage centered inside `md`/`lg` rings or beside `sm` rings. */
  showValue?: boolean;
};

export const PROGRESS_RING_PARTS = {
  circle: "acme-progress-ring__circle",
  track: "acme-progress-ring__track",
  range: "acme-progress-ring__range",
  value: "acme-progress-ring__value",
} as const;

/** Whole percentage from 0 to 100 for a 0..1 progress fraction. */
export function progressRingPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.min(1, Math.max(0, value)) * 100);
}

/** Machine props shared across the web frameworks for `@zag-js/progress`. */
export function progressRingMachineProps(value: number): Omit<progress.Props, "id"> {
  return {
    min: 0,
    max: 100,
    value: progressRingPercent(value),
    translations: {
      value: ({ percent }) => `${Math.round(percent)}%`,
    },
  };
}
