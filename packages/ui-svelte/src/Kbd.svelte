<script module lang="ts">
  import type { KbdBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";
  export type KbdProps = KbdBaseProps & RootProps;
</script>

<script lang="ts">
  import { classes, rootAttributes } from "@acme/ui-core";
  let { label, class: className, style, ...rest }: KbdProps = $props();
</script>

<kbd {...rootAttributes(rest)} class={classes("acme-kbd", className)} {style}>{label}</kbd>
