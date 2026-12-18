export type SplitButtonVariant = "primary" | "secondary";
export type SplitButtonSize = "sm" | "md" | "lg";

export type SplitButtonItem = {
  id: string;
  label: string;
  disabled?: boolean;
  danger?: boolean;
};

/** SplitButton's props in every framework, short of `onPress` and `onSelect`. */
export type SplitButtonBaseProps = {
  /** Label of the primary action button. */
  label: string;
  /** Secondary actions shown in the attached dropdown menu. */
  items: readonly SplitButtonItem[];
  /** Visual variant shared by both halves. Defaults to `"secondary"`. */
  variant?: SplitButtonVariant;
  /** Control size shared by both halves. Defaults to `"md"`. */
  size?: SplitButtonSize;
  disabled?: boolean;
  /** Accessible label for the menu trigger half; falls back to `labels.moreActions`. */
  menuLabel?: string;
};

export const SPLIT_BUTTON_PARTS = {
  root: "acme-split-button",
  action: "acme-split-button__action",
  trigger: "acme-split-button__trigger",
} as const;
