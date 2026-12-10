import { FORM_FIELD_PARTS, type FormFieldBaseProps, classes, rootPart } from "@acme/ui-core";
import { createUniqueId, type Element, Show } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type FormFieldProps = FormFieldBaseProps &
  RootProps & {
    children?: Element;
  };

const ROOT = rootPart("FormField");

export function FormField(props: FormFieldProps) {
  const descriptionId = createUniqueId();
  const errorId = createUniqueId();

  return (
    <div
      {...rootAttributes(props)}
      data-disabled={props.disabled ? "true" : undefined}
      data-invalid={props.error ? "true" : undefined}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <label for={props.htmlFor} class={FORM_FIELD_PARTS.label}>
        <span>{props.label}</span>
        <Show when={props.required}>
          <span class={FORM_FIELD_PARTS.required} aria-hidden="true">
            *
          </span>
        </Show>
      </label>
      <div class={FORM_FIELD_PARTS.control}>{props.children}</div>
      <Show when={props.description && !props.error}>
        <p id={descriptionId} class={FORM_FIELD_PARTS.description}>
          {props.description}
        </p>
      </Show>
      <Show when={props.error}>
        <p id={errorId} role="alert" class={FORM_FIELD_PARTS.error}>
          {props.error}
        </p>
      </Show>
    </div>
  );
}
