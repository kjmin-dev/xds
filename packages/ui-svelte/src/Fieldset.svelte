<script module lang="ts">
  import type { FieldsetBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type FieldsetProps = FieldsetBaseProps &
    RootProps & {
      children?: Snippet;
    };
</script>

<script lang="ts">
  import { FIELDSET_PARTS, classes, rootAttributes, rootPart } from "@acme/ui-core";

  let {
    legend,
    description,
    error,
    disabled = false,
    children,
    class: className,
    style,
    ...rest
  }: FieldsetProps = $props();

  const baseId = $props.id();
  const descriptionId = `${baseId}-desc`;
  const errorId = `${baseId}-err`;
  const describedBy = $derived(
    [description ? descriptionId : "", error ? errorId : ""].filter(Boolean).join(" ") || undefined,
  );
</script>

<fieldset
  {...rootAttributes(rest)}
  {disabled}
  aria-describedby={describedBy}
  data-invalid={error ? "true" : undefined}
  class={classes(rootPart("Fieldset"), className)}
  {style}
>
  <legend class={FIELDSET_PARTS.legend}>{legend}</legend>
  {#if description}
    <p id={descriptionId} class={FIELDSET_PARTS.description}>{description}</p>
  {/if}
  <div class={FIELDSET_PARTS.body}>
    {@render children?.()}
  </div>
  {#if error}
    <p id={errorId} role="alert" class={FIELDSET_PARTS.error}>{error}</p>
  {/if}
</fieldset>
