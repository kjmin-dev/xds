<script module lang="ts">
  import type { AspectRatioBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type { AspectRatioValue } from "@acme/ui-core";

  export type AspectRatioProps = AspectRatioBaseProps &
    RootProps & {
      children: Snippet;
    };
</script>

<script lang="ts">
  import { ASPECT_RATIO_PARTS, classes, rootAttributes, rootPart } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";

  let { ratio: ownRatio, children, class: className, style, ...rest }: AspectRatioProps = $props();

  const defaults = useDefaults("AspectRatio");
  const ratio = $derived(ownRatio ?? defaults().ratio ?? "16:9");
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("AspectRatio"), className)}
  {style}
  data-ratio={ratio}
>
  <div class={ASPECT_RATIO_PARTS.content}>
    {@render children()}
  </div>
</div>
