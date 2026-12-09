import { FIELDSET_PARTS, type FieldsetBaseProps, classes, rootPart } from "@acme/ui-core";
import { createUniqueId, type Element, Show } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type FieldsetProps = FieldsetBaseProps &
  RootProps & {
    children?: Element;
  };

const ROOT = rootPart("Fieldset");

export function Fieldset(props: FieldsetProps) {
  const descriptionId = createUniqueId();
  const errorId = createUniqueId();
  const describedBy = () =>
    [props.description ? descriptionId : "", props.error ? errorId : ""]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <fieldset
      {...rootAttributes(props)}
      disabled={props.disabled}
      aria-describedby={describedBy()}
      data-invalid={props.error ? "true" : undefined}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <legend class={FIELDSET_PARTS.legend}>{props.legend}</legend>
      <Show when={props.description}>
        <p id={descriptionId} class={FIELDSET_PARTS.description}>
          {props.description}
        </p>
      </Show>
      <div class={FIELDSET_PARTS.body}>{props.children}</div>
      <Show when={props.error}>
        <p id={errorId} role="alert" class={FIELDSET_PARTS.error}>
          {props.error}
        </p>
      </Show>
    </fieldset>
  );
}
