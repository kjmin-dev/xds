<!--
  @component
  What a Popover draws while it is open: the surface, with its title, its close button and its
  content. A component of its own so that the controls in it get none of the trigger props the
  Popover gives its trigger. Only for Popover: the index does not export it.
-->
<script lang="ts">
  import { x } from "@acme/tokens/icons";
  import { classes, POPOVER_PARTS, rootAttributes } from "@acme/ui-core";
  import type * as popover from "@zag-js/popover";
  import { mergeProps, type PropTypes } from "@zag-js/svelte";
  import type { Snippet } from "svelte";
  import IconButton from "./IconButton.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { resetTrigger } from "./trigger.svelte.ts";

  let {
    api,
    title,
    closeLabel,
    class: className,
    style,
    attributes,
    children,
    content = $bindable(),
  }: {
    api: () => popover.Api<PropTypes>;
    title: string;
    closeLabel: string | undefined;
    class: string | undefined;
    style: string | undefined;
    attributes: Record<string, unknown>;
    children: Snippet | undefined;
    content: HTMLElement | undefined;
  } = $props();

  // Nothing inside opens an overlay from a control outside it.
  resetTrigger();
  const labels = useLabels();
  const present = createPresence(
    () => api().open,
    () => [content],
  );
</script>

{#if present()}
  <Portal>
    <div {...api().getPositionerProps()} class={POPOVER_PARTS.positioner}>
      <!-- Shown until its exit animation ends; Zag would hide it as it closes. -->
      <section
        {...mergeProps(api().getContentProps(), {
          ...rootAttributes(attributes),
          class: classes("acme-popover", className),
          style,
        })}
        bind:this={content}
        hidden={false}
      >
        <div class={POPOVER_PARTS.header}>
          <h2 {...api().getTitleProps()} class={POPOVER_PARTS.title}>{title}</h2>
          <IconButton
            icon={x}
            label={closeLabel ?? labels().close}
            variant="ghost"
            size="sm"
            class={POPOVER_PARTS.close}
            onPress={() => api().setOpen(false)}
          />
        </div>
        {#if children}
          <div class={POPOVER_PARTS.body}>{@render children()}</div>
        {/if}
      </section>
    </div>
  </Portal>
{/if}
