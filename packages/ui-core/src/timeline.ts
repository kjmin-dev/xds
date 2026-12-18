export type TimelineTone = "neutral" | "accent" | "success" | "warning" | "danger";

export type TimelineItem = {
  id: string;
  title: string;
  description?: string;
  timestamp?: string;
  tone?: TimelineTone;
};

/** Timeline's props in every framework. */
export type TimelineBaseProps = {
  items: readonly TimelineItem[];
};

export const TIMELINE_PARTS = {
  root: "acme-timeline",
  item: "acme-timeline__item",
  rail: "acme-timeline__rail",
  dot: "acme-timeline__dot",
  line: "acme-timeline__line",
  content: "acme-timeline__content",
  header: "acme-timeline__header",
  title: "acme-timeline__title",
  timestamp: "acme-timeline__timestamp",
  description: "acme-timeline__description",
} as const;
