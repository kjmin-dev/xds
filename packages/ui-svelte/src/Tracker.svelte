<script module lang="ts">
  import type { TrackerBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { TrackerSegment, TrackerSize, TrackerTone } from "@acme/ui-core";

  export type TrackerProps = TrackerBaseProps & RootProps;
</script>

<script lang="ts">
  import { classes, rootAttributes, rootPart, TRACKER_PARTS } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";

  const props: TrackerProps = $props();
  const defaults = useDefaults("Tracker");

  const size = $derived(props.size ?? defaults().size ?? "md");
  const root = $derived(rootAttributes(props));
</script>

<div
  {...root}
  role="group"
  aria-label={props.label}
  data-size={size}
  class={classes(rootPart("Tracker"), props.class)}
  style={props.style}
>
  {#each props.segments as segment (segment.id)}
    <span
      class={TRACKER_PARTS.segment}
      data-tone={segment.tone}
      title={segment.label}
      role={segment.label ? "img" : undefined}
      aria-label={segment.label || undefined}
    ></span>
  {/each}
</div>
