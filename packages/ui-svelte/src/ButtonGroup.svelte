<script module lang="ts">
  import type { ButtonGroupBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type { ButtonGroupOrientation } from "@acme/ui-core";

  export type ButtonGroupProps = ButtonGroupBaseProps &
    RootProps & {
      children?: Snippet;
    };
</script>

<script lang="ts">
  import { buttonGroupClass, classes, rootAttributes, rootPart } from "@acme/ui-core";

  let {
    label,
    orientation = "horizontal",
    attached = false,
    children,
    class: className,
    style,
    ...rest
  }: ButtonGroupProps = $props();
</script>

<div
  {...rootAttributes(rest)}
  role="group"
  aria-label={label}
  class={classes(rootPart("ButtonGroup"), buttonGroupClass({ orientation, attached }), className)}
  {style}
>
  {@render children?.()}
</div>
