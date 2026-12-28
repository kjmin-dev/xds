<!--
  @component
  What Tooltip draws, at the placement it is given: a collapsed Sidebar names its icons at the
  end edge, on the side of the content, where they do not cover their neighbours. Only for this
  package's own components: the index does not export it.
-->
<script lang="ts">
  import { motion, space } from "@acme/tokens";
  import {
    classes,
    readCssMs,
    readCssPx,
    rootAttributes,
    tooltipClass,
    tooltipStyleString,
    tooltipVariantAttributes,
    type TooltipVariantStyle,
  } from "@acme/ui-core";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import * as tooltip from "@zag-js/tooltip";
  import type { Snippet } from "svelte";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import type { RootProps } from "./root.ts";
  import { provideTrigger, type TriggerProps } from "./trigger.svelte.ts";

  let {
    variant,
    label,
    shortcut,
    placement,
    class: className,
    style,
    children,
    ...rest
  }: RootProps & {
    variant?: TooltipVariantStyle | undefined;
    label: string;
    shortcut?: string | undefined;
    placement: () => tooltip.Placement;
    children: Snippet;
  } = $props();

  const id = $props.id();
  const service = useMachine(tooltip.machine, () => ({
    id,
    // The app's id names the tooltip, and the control's aria-describedby points there.
    ids: rest.id === undefined ? undefined : { content: rest.id },
    openDelay: readCssMs(
      null,
      "--acme-motion-duration-tooltip-delay",
      motion.duration.tooltipDelay,
    ),
    closeDelay: 0,
    // The pointer can go from the control onto the tooltip, and it stays while the pointer is
    // there: whoever enlarges the screen reads it by moving over it (WCAG 1.4.13).
    interactive: true,
    // It stays and follows its control when the page scrolls, for as long as the control keeps
    // focus or the pointer. Tabbing to a control out of view scrolls the page, and a tooltip
    // closed by that scroll would never show for it.
    closeOnScroll: false,
    positioning: { placement: placement(), gutter: readCssPx(null, "--acme-space-1", space[1]) },
  }));
  const api = $derived(tooltip.connect(service, normalizeProps));
  provideTrigger(() => api.getTriggerProps() as TriggerProps, mergeProps);
  let content = $state<HTMLDivElement>();
  const present = createPresence(
    () => api.open,
    () => [content],
  );
</script>

{@render children()}
{#if present()}
  <Portal>
    <div {...api.getPositionerProps()} class="acme-tooltip__positioner">
      <!-- Shown until its exit animation ends; Zag would hide it as it closes. -->
      <div
        {...mergeProps(api.getContentProps(), {
          ...tooltipVariantAttributes(variant),
          ...rootAttributes(rest),
          class: classes(tooltipClass(variant), className),
          style: tooltipStyleString(variant, style),
        })}
        bind:this={content}
        hidden={false}
      >
        {label}{#if shortcut}<kbd class="acme-tooltip__shortcut">{shortcut}</kbd>{/if}
      </div>
    </div>
  </Portal>
{/if}
