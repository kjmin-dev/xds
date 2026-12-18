export type StatusDotTone = "neutral" | "accent" | "success" | "warning" | "danger";
export type StatusDotSize = "sm" | "md" | "lg";

/** StatusDot's props in every framework. */
export type StatusDotBaseProps = {
  /** Semantic color of the dot. Defaults to `"neutral"`. */
  tone?: StatusDotTone;
  /** Dot diameter. Defaults to `"md"`. */
  size?: StatusDotSize;
  /** Enables a subtle pulse animation (automatically disabled under `prefers-reduced-motion`). */
  pulse?: boolean;
  /** Optional visible text label beside the dot. */
  label?: string;
};

export function statusDotClass(options: {
  tone?: StatusDotTone | undefined;
  size?: StatusDotSize | undefined;
  pulse?: boolean | undefined;
}): string {
  const tone = options.tone ?? "neutral";
  const size = options.size ?? "md";
  return `acme-status-dot__dot acme-status-dot__dot--${tone} acme-status-dot__dot--${size}${options.pulse ? " acme-status-dot__dot--pulse" : ""}`;
}

export const STATUS_DOT_PARTS = {
  root: "acme-status-dot",
  label: "acme-status-dot__label",
} as const;
