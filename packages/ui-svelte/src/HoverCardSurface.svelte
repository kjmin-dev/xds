<script lang="ts">
  import { classes, leaveHoverCard, rootAttributes } from "@acme/ui-core";
  import type * as hoverCard from "@zag-js/hover-card";
  import { mergeProps, type PropTypes } from "@zag-js/svelte";
  import type { Snippet } from "svelte";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { resetTrigger } from "./trigger.svelte.ts";

  let {
    api,
    class: className,
    style,
    attributes,
    children,
    content = $bindable(),
  }: {
    api: () => hoverCard.Api<PropTypes>;
    class: string | undefined;
    style: string | undefined;
    attributes: Record<string, unknown>;
    children: Snippet | undefined;
    content: HTMLElement | undefined;
  } = $props();

  // Nothing inside opens an overlay from a control outside it.
  resetTrigger();
  const present = createPresence(
    () => api().open,
    () => [content],
  );
</script>

{#if present()}
  <Portal>
    <div {...api().getPositionerProps()} class="acme-hover-card__positioner">
      <!-- Shown until its exit animation ends; Zag would hide it as it closes. -->
      <section
        {...mergeProps(api().getContentProps(), {
          ...rootAttributes(attributes),
          class: classes("acme-hover-card", className),
          style,
          onkeydown: leaveHoverCard,
        })}
        bind:this={content}
        hidden={false}
      >
        {@render children?.()}
      </section>
    </div>
  </Portal>
{/if}
