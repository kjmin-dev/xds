<script module lang="ts">
  import type { InputGroupBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type InputGroupProps = InputGroupBaseProps &
    RootProps & {
      children?: Snippet;
    };
</script>

<script lang="ts">
  import {
    classes,
    INPUT_GROUP_PARTS,
    inputGroupClass,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";

  let {
    startAddon,
    endAddon,
    disabled = false,
    invalid = false,
    children,
    class: className,
    style,
    ...rest
  }: InputGroupProps = $props();
</script>

<div
  {...rootAttributes(rest)}
  data-disabled={disabled ? "" : undefined}
  data-invalid={invalid ? "" : undefined}
  class={classes(rootPart("InputGroup"), inputGroupClass({ disabled, invalid }), className)}
  {style}
>
  {#if startAddon}
    <span class={INPUT_GROUP_PARTS.addonStart}>{startAddon}</span>
  {/if}
  <div class={INPUT_GROUP_PARTS.control}>{@render children?.()}</div>
  {#if endAddon}
    <span class={INPUT_GROUP_PARTS.addonEnd}>{endAddon}</span>
  {/if}
</div>
