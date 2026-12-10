import {
  FORM_FIELD_PARTS,
  type FormFieldBaseProps,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { type ReactNode, useId } from "react";
import type { RootProps } from "./root.ts";

export type FormFieldProps = FormFieldBaseProps &
  RootProps & {
    children?: ReactNode;
  };

/** Wraps a form control with consistent label, required marker, description, and error text. */
export function FormField(props: FormFieldProps) {
  const {
    label,
    description,
    error,
    required = false,
    disabled = false,
    htmlFor,
    children,
    className,
    style,
  } = props;
  const descriptionId = useId();
  const errorId = useId();

  return (
    <div
      {...rootAttributes(props)}
      data-disabled={disabled ? "true" : undefined}
      data-invalid={error ? "true" : undefined}
      className={classes(rootPart("FormField"), className)}
      style={style}
    >
      <label htmlFor={htmlFor} className={FORM_FIELD_PARTS.label}>
        <span>{label}</span>
        {required && (
          <span className={FORM_FIELD_PARTS.required} aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className={FORM_FIELD_PARTS.control}>{children}</div>
      {description && !error && (
        <p id={descriptionId} className={FORM_FIELD_PARTS.description}>
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className={FORM_FIELD_PARTS.error}>
          {error}
        </p>
      )}
    </div>
  );
}
