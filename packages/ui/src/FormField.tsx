import {
  FORM_FIELD_PARTS,
  type FormFieldBaseProps,
  classes,
  linkFormControl,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { type ReactNode, useEffect, useId, useRef } from "react";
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
  const labelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const invalid = Boolean(error);
  const describedBy = invalid ? errorId : description ? descriptionId : undefined;
  useEffect(
    () =>
      linkFormControl(rootRef.current, {
        htmlFor,
        labelledBy: labelId,
        describedBy,
        required,
        invalid,
      }),
    [htmlFor, labelId, describedBy, required, invalid],
  );

  return (
    <div
      {...rootAttributes(props)}
      ref={rootRef}
      data-disabled={disabled ? "true" : undefined}
      data-invalid={error ? "true" : undefined}
      className={classes(rootPart("FormField"), className)}
      style={style}
    >
      <label id={labelId} htmlFor={htmlFor} className={FORM_FIELD_PARTS.label}>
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
