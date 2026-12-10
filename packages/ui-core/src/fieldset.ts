export type FieldsetBaseProps = {
  legend: string;
  description?: string;
  error?: string;
  disabled?: boolean;
};

export const FIELDSET_PARTS = {
  root: "acme-fieldset",
  legend: "acme-fieldset__legend",
  description: "acme-fieldset__description",
  body: "acme-fieldset__body",
  error: "acme-fieldset__error",
} as const;
