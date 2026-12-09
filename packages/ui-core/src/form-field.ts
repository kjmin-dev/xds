export type FormFieldBaseProps = {
  label: string;
  description?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  htmlFor?: string;
};

export const FORM_FIELD_PARTS = {
  root: "acme-form-field",
  label: "acme-form-field__label",
  required: "acme-form-field__required",
  control: "acme-form-field__control",
  description: "acme-form-field__description",
  error: "acme-form-field__error",
} as const;
