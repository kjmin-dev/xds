<!--
  @component
  How far along something is, from 0 to 1. Without a value the work is of
  unknown length. `label` says what is progressing; a screen reader reads it with the percentage.
-->
<script module lang="ts">
  import type { ProgressBarBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type ProgressBarProps = ProgressBarBaseProps & RootProps;
</script>

<script lang="ts">
  import {
    classes,
    progressBarClass,
    progressBarState,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";

  let { value, label, class: className, style, ...rest }: ProgressBarProps = $props();

  const state = $derived(progressBarState(value));
</script>

<div
  {...rootAttributes(rest)}
  role="progressbar"
  aria-label={label}
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={state.percent}
  class={classes(rootPart("ProgressBar"), progressBarClass, className)}
  {style}
>
  <div class={state.fill} style:width={state.width}></div>
</div>
