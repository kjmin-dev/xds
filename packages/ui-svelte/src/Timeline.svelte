<script module lang="ts">
  import type { TimelineBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { TimelineItem, TimelineTone } from "@acme/ui-core";

  export type TimelineProps = TimelineBaseProps & RootProps;
</script>

<script lang="ts">
  import { classes, rootAttributes, rootPart, TIMELINE_PARTS } from "@acme/ui-core";

  let { items, class: className, style, ...rest }: TimelineProps = $props();
</script>

<ol
  {...rootAttributes(rest)}
  class={classes(rootPart("Timeline"), TIMELINE_PARTS.root, className)}
  {style}
>
  {#each items as item (item.id)}
    <li class={TIMELINE_PARTS.item}>
      <div class={TIMELINE_PARTS.rail} aria-hidden="true">
        <span class={`${TIMELINE_PARTS.dot} ${TIMELINE_PARTS.dot}--${item.tone ?? "neutral"}`}
        ></span>
        <span class={TIMELINE_PARTS.line}></span>
      </div>
      <div class={TIMELINE_PARTS.content}>
        <div class={TIMELINE_PARTS.header}>
          <span class={TIMELINE_PARTS.title}>{item.title}</span>
          {#if item.timestamp}
            <span class={TIMELINE_PARTS.timestamp}>{item.timestamp}</span>
          {/if}
        </div>
        {#if item.description}
          <p class={TIMELINE_PARTS.description}>{item.description}</p>
        {/if}
      </div>
    </li>
  {/each}
</ol>
