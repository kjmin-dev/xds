export type CollapsibleBaseProps = {
  title: string;
  open?: boolean;
  defaultOpen?: boolean;
  disabled?: boolean;
};

export const COLLAPSIBLE_PARTS = {
  root: "acme-collapsible",
  trigger: "acme-collapsible__trigger",
  title: "acme-collapsible__title",
  chevron: "acme-collapsible__chevron",
  panel: "acme-collapsible__panel",
  content: "acme-collapsible__content",
} as const;
