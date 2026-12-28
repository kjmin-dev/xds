<script module lang="ts">
  import type { FormFieldBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type FormFieldProps = FormFieldBaseProps &
    RootProps & {
      children?: Snippet;
    };
</script>

<script lang="ts">
  import {
    FORM_FIELD_PARTS,
    classes,
    linkFormControl,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";

  let {
    label,
    description,
    error,
    required = false,
    disabled = false,
    htmlFor,
    children,
    class: className,
    style,
    ...rest
  }: FormFieldProps = $props();

  const baseId = $props.id();
  const descriptionId = `${baseId}-desc`;
  const errorId = `${baseId}-err`;
  const labelId = `${baseId}-label`;
  const invalid = $derived(Boolean(error));
  const describedBy = $derived(invalid ? errorId : description ? descriptionId : undefined);
</script>

<div
  {...rootAttributes(rest)}
  {@attach (root) =>
    linkFormControl(root, { htmlFor, labelledBy: labelId, describedBy, required, invalid })}
  data-disabled={disabled ? "true" : undefined}
  data-invalid={error ? "true" : undefined}
  class={classes(rootPart("FormField"), className)}
  {style}
>
  <label id={labelId} for={htmlFor} class={FORM_FIELD_PARTS.label}>
    <span>{label}</span>
    {#if required}
      <span class={FORM_FIELD_PARTS.required} aria-hidden="true">*</span>
    {/if}
  </label>
  <div class={FORM_FIELD_PARTS.control}>
    {@render children?.()}
  </div>
  {#if description && !error}
    <p id={descriptionId} class={FORM_FIELD_PARTS.description}>{description}</p>
  {/if}
  {#if error}
    <p id={errorId} role="alert" class={FORM_FIELD_PARTS.error}>{error}</p>
  {/if}
</div>
