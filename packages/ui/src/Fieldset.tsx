import {
  FIELDSET_PARTS,
  type FieldsetBaseProps,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { type ReactNode, useId } from "react";
import type { RootProps } from "./root.ts";

export type FieldsetProps = FieldsetBaseProps &
  RootProps & {
    children?: ReactNode;
  };

/** Groups related form controls under a shared legend, description, and error state. */
export function Fieldset(props: FieldsetProps) {
  const { legend, description, error, disabled = false, children, className, style } = props;
  const descriptionId = useId();
  const errorId = useId();
  const describedBy = [description ? descriptionId : undefined, error ? errorId : undefined]
    .filter(Boolean)
    .join(" ");

  return (
    <fieldset
      {...rootAttributes(props)}
      disabled={disabled}
      aria-describedby={describedBy || undefined}
      data-invalid={error ? "true" : undefined}
      className={classes(rootPart("Fieldset"), className)}
      style={style}
    >
      <legend className={FIELDSET_PARTS.legend}>{legend}</legend>
      {description && (
        <p id={descriptionId} className={FIELDSET_PARTS.description}>
          {description}
        </p>
      )}
      <div className={FIELDSET_PARTS.body}>{children}</div>
      {error && (
        <p id={errorId} role="alert" className={FIELDSET_PARTS.error}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
