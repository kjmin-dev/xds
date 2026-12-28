import {
  FORM_FIELD_PARTS,
  type FormFieldBaseProps,
  classes,
  linkFormControl,
  rootPart,
} from "@acme/ui-core";
import { createEffect, createUniqueId, type Element, Show } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type FormFieldProps = FormFieldBaseProps &
  RootProps & {
    children?: Element;
  };

const ROOT = rootPart("FormField");

export function FormField(props: FormFieldProps) {
  const descriptionId = createUniqueId();
  const errorId = createUniqueId();
  const labelId = createUniqueId();
  let root!: HTMLDivElement;
  createEffect(
    () => ({
      htmlFor: props.htmlFor,
      labelledBy: labelId,
      describedBy: props.error ? errorId : props.description ? descriptionId : undefined,
      required: props.required ?? false,
      invalid: Boolean(props.error),
    }),
    (link) => linkFormControl(root, link),
  );

  return (
    <div
      {...rootAttributes(props)}
      ref={(element) => {
        root = element;
      }}
      data-disabled={props.disabled ? "true" : undefined}
      data-invalid={props.error ? "true" : undefined}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <label id={labelId} for={props.htmlFor} class={FORM_FIELD_PARTS.label}>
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
