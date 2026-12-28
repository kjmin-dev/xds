/** TextField's props in every framework, short of `onChange` and the `leading` and `trailing` slots. */
export type TextFieldBaseProps = {
  /** Always visible. A placeholder is not a label: it disappears as soon as the person types. */
  label: string;
  /**
   * The text. Leave it out for a field that keeps its own, from `defaultValue`: the field is
   * controlled whenever `value` is given.
   */
  value?: string;
  /** The first text of a field that keeps its own, without `value`. */
  defaultValue?: string;
  /** The text can be selected and copied but not changed, and is still submitted with a form. */
  readOnly?: boolean;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** What is wrong and how to fix it. Clear it when the value changes. */
  error?: string | undefined;
  placeholder?: string;
  /** A text area of `rows` lines, which scrolls beyond that. `type` does not apply to it. */
  multiline?: boolean;
  rows?: number;
  /** The field takes no more characters than this, and counts them under its end edge. */
  maxLength?: number;
  name?: string;
  /** Masks typed characters for passwords on one-line fields. */
  secure?: boolean;
  type?: TextFieldType;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email" | "url" | "search";
  autoComplete?: AutoFill | (string & {});
  autoFocus?: boolean;
  required?: boolean;
  disabled?: boolean;
};

/** The `type` of a one-line field: the input types that take typed text, and any other. */
export type TextFieldType =
  | "text"
  | "email"
  | "password"
  | "search"
  | "tel"
  | "url"
  | "number"
  | (string & {});

/** Effective HTML input `type` for a one-line TextField when `secure` is set. */
export function textFieldInputType(
  type: TextFieldType | undefined,
  secure: boolean | undefined,
): TextFieldType {
  return secure ? "password" : (type ?? "text");
}

/** SearchField's props in every framework, short of `onChange` and `onSubmit`. */
export type SearchFieldBaseProps = {
  /** The query. Leave it out for a field that keeps its own, from `defaultValue`. */
  value?: string;
  /** The first query of a field that keeps its own, without `value`. */
  defaultValue?: string;
  /** The query can be selected and copied but not changed. */
  readOnly?: boolean;
  /** The accessible name. It is not shown: the search icon says what the field is for. */
  label: string;
  placeholder?: string;
  /** The name the query is submitted under with a form. */
  name?: string;
  disabled?: boolean;
  /**
   * Names the control that empties the field, for assistive technology. The `clear` label of a
   * `Labels` provider unless set.
   */
  clearLabel?: string;
};
