export type StatDeltaTone = "neutral" | "success" | "danger";

/** StatCard's props in every framework. */
export type StatCardBaseProps = {
  /** Metric name shown above the value. */
  label: string;
  /** Formatted metric value rendered with `tabular-nums`. */
  value: string;
  /** Optional trend delta string (e.g. `"+12.4%"`). */
  delta?: string;
  /** Semantic tone of `delta`. Defaults to `"neutral"`. */
  deltaTone?: StatDeltaTone;
  /** Optional supporting caption beneath the metric. */
  description?: string;
  /** Optional numeric series rendered as an inline `Sparkline`. */
  sparkline?: readonly number[];
};

export const STAT_CARD_PARTS = {
  root: "acme-stat-card",
  header: "acme-stat-card__header",
  label: "acme-stat-card__label",
  body: "acme-stat-card__body",
  valueRow: "acme-stat-card__value-row",
  value: "acme-stat-card__value",
  delta: "acme-stat-card__delta",
  description: "acme-stat-card__description",
  sparkline: "acme-stat-card__sparkline",
} as const;
