export type SpoilerBaseProps = {
  label: string;
  maxLines?: number;
  expanded?: boolean;
  defaultExpanded?: boolean;
  expandLabel?: string;
  collapseLabel?: string;
};

export const SPOILER_PARTS = {
  root: "acme-spoiler",
  content: "acme-spoiler__content",
  toggle: "acme-spoiler__toggle",
} as const;
