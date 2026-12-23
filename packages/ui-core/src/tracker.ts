export type TrackerTone = "success" | "warning" | "danger" | "info" | "empty";
export type TrackerSize = "sm" | "md" | "lg";

export type TrackerSegment = {
  /** Stable identifier for the segment. */
  id: string;
  /** Semantic status tone for the segment block. */
  tone: TrackerTone;
  /** What the block says to assistive technology, and under the pointer. */
  label?: string;
};

/** Tracker's props in every framework. */
export type TrackerBaseProps = {
  /** Accessible name describing the status tracker. */
  label: string;
  /** Ordered status blocks displayed left-to-right. */
  segments: readonly TrackerSegment[];
  /** Height size of the status blocks. Defaults to `"md"`. */
  size?: TrackerSize;
};

export const TRACKER_PARTS = {
  root: "acme-tracker",
  segment: "acme-tracker__segment",
} as const;
