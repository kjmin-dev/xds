<script module lang="ts">
  import type { HoverCardBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  /** Its root is the surface, while it is open, not its trigger. */
  export type HoverCardProps = HoverCardBaseProps &
    RootProps & {
      /** The control that opens it: a Button, an IconButton or a Link. */
      trigger: Snippet;
      /** Called with whether it is open, as it opens and closes. */
      onOpenChange?: (open: boolean) => void;
      /** What it holds: a few lines of text, a short form, actions. */
      children?: Snippet;
    };
</script>

<script lang="ts">
  import {
    closeHoverCardWithFocus,
    enterHoverCard,
    hoverCardOptions,
    hoverCardTriggerProps,
  } from "@acme/ui-core";
  import * as hoverCard from "@zag-js/hover-card";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { controllable } from "./controllable.svelte.ts";
  import HoverCardSurface from "./HoverCardSurface.svelte";
  import { provideTrigger, type TriggerProps } from "./trigger.svelte.ts";

  // `open` stays in the rest, where whether it is given at all can be asked.
  let {
    openDelay,
    placement,
    closeDelay,
    defaultOpen,
    onOpenChange,
    trigger,
    children,
    class: className,
    style,
    ...rest
  }: HoverCardProps = $props();

  const control = controllable<boolean | undefined, boolean>(
    () => rest,
    "open",
    () => rest.open,
    () => defaultOpen ?? false,
    () => onOpenChange,
  );
  const id = $props.id();
  let content = $state<HTMLElement>();
  const service = useMachine(hoverCard.machine, () => ({
    id,
    // The app's id names the surface, and the trigger's aria-controls points there.
    ids: rest.id === undefined ? undefined : { content: rest.id },
    open: control.current ?? false,
    ...hoverCardOptions(
      { placement, openDelay, closeDelay },
      rest.id ?? `${id}:content`,
      control.set,
    ),
  }));
  const api = $derived(hoverCard.connect(service, normalizeProps));
  const openId = $derived(api.open ? (rest.id ?? `${id}:content`) : undefined);
  $effect(() => (openId ? closeHoverCardWithFocus(openId, () => control.set(false)) : undefined));
  // The class is added to the control's own and changes nothing of its look: a hover card opens
  // without a press.
  provideTrigger(
    () =>
      mergeProps(api.getTriggerProps(), {
        class: "acme-hover-card__trigger",
        ...hoverCardTriggerProps(rest.id ?? `${id}:content`, api.open),
        onkeydown: enterHoverCard,
      }) as TriggerProps,
    mergeProps,
  );
  // What the app gives the root, without `open`, which is the machine's.
  const { open: _open, ...attributes } = $derived(rest);
</script>

{@render trigger()}
<HoverCardSurface api={() => api} class={className} {style} {attributes} {children} bind:content />
