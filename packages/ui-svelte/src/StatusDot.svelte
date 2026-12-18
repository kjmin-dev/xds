<script module lang="ts">
  import type { StatusDotBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { StatusDotSize, StatusDotTone } from "@acme/ui-core";

  export type StatusDotProps = StatusDotBaseProps & RootProps;
</script>

<script lang="ts">
  import {
    classes,
    rootAttributes,
    rootPart,
    STATUS_DOT_PARTS,
    statusDotClass,
  } from "@acme/ui-core";

  let {
    tone = "neutral",
    size = "md",
    pulse = false,
    label,
    class: className,
    style,
    ...rest
  }: StatusDotProps = $props();
</script>

<span
  {...rootAttributes(rest)}
  class={classes(rootPart("StatusDot"), STATUS_DOT_PARTS.root, className)}
  {style}
>
  <span class={statusDotClass({ tone, size, pulse })} aria-hidden={label ? true : undefined}></span>
  {#if label}
    <span class={STATUS_DOT_PARTS.label}>{label}</span>
  {/if}
</span>
