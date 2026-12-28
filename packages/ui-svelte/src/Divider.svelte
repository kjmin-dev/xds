<!--
  @component
  A line between groups of content. Decorative lines use the low-contrast border color.
-->
<script module lang="ts">
  import type { RootProps } from "./root.ts";

  export type DividerProps = RootProps;
</script>

<script lang="ts">
  import { classes, dividerClass, rootAttributes, rootPart } from "@acme/ui-core";

  let { class: className, style, ...rest }: DividerProps = $props();
</script>

<hr
  role="presentation"
  {...rootAttributes(rest)}
  class={classes(rootPart("Divider"), dividerClass, className)}
  {style}
/>
