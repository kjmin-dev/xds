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
  import { FORM_FIELD_PARTS, classes, rootAttributes, rootPart } from "@acme/ui-core";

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
</script>

<div
  {...rootAttributes(rest)}
  data-disabled={disabled ? "true" : undefined}
  data-invalid={error ? "true" : undefined}
  class={classes(rootPart("FormField"), className)}
  {style}
>
  <label for={htmlFor} class={FORM_FIELD_PARTS.label}>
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
