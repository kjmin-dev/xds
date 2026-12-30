<!--
  @component
  A viewer over the whole window for pictures, one at a time. It is a modal dialog named by the
  picture's `alt`. The controls and the arrow keys go through the items and stop at both ends.

  Its `class` and `style` are the viewer's, not the scrim's.
-->
<script module lang="ts">
  import type { LightboxBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { LightboxItem } from "@acme/ui-core";

  export type LightboxProps = LightboxBaseProps &
    RootProps & {
      onIndexChange?: (index: number) => void;
      /** Called with false on Escape, on a press beside the viewer and by its close control. */
      onOpenChange?: (open: boolean) => void;
    };
</script>

<script lang="ts">
  import { chevronLeft, chevronRight, x } from "@acme/tokens/icons";
  import {
    captureFocusOrigin,
    clampLightboxIndex,
    classes,
    dialogMachine,
    LIGHTBOX_PARTS,
    leaveEscapeToFields,
    lightboxKeyIndex,
    rootAttributes,
    rootPart,
    trackPointerFocus,
  } from "@acme/ui-core";
  import * as dialog from "@zag-js/dialog";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { untrack } from "svelte";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { resetTrigger } from "./trigger.svelte.ts";

  let {
    open,
    items,
    index: given,
    closeLabel,
    previousLabel,
    nextLabel,
    onIndexChange,
    onOpenChange,
    class: className,
    style,
    ...rest
  }: LightboxProps = $props();

  const id = $props.id();
  const captionId = `${id}-caption`;
  const labels = useLabels();
  let backdrop = $state<HTMLDivElement>();
  let positioner = $state<HTMLDivElement>();
  let viewer = $state<HTMLElement>();
  let opener: HTMLElement | null = null;
  let wasOpen = false;
  // The item that is zoomed, so that another one never starts so.
  let zoomed = $state<string>();

  const index = $derived(clampLightboxIndex(given, items.length));
  const current = $derived(items[index]);
  const shown = $derived(open && current !== undefined);
  const first = $derived(index === 0);
  const last = $derived(index >= items.length - 1);
  const isZoomed = $derived(zoomed !== undefined && zoomed === current?.id);

  $effect.pre(() => {
    trackPointerFocus();
    if (shown && !wasOpen) {
      opener = untrack(() => captureFocusOrigin(viewer));
      zoomed = undefined;
    }
    wasOpen = shown;
  });
  const service = useMachine(dialogMachine, () => ({
    id,
    // The app's id goes on the viewer, where Zag looks for it by this one.
    ids: { content: rest.id },
    "aria-label": current?.alt,
    open: shown,
    onOpenChange: (details: dialog.OpenChangeDetails) => {
      if (!details.open) onOpenChange?.(false);
    },
    dismissable: leaveEscapeToFields,
    // The viewer itself: a screen reader then reads what the picture is, and the arrow keys work.
    initialFocusEl: () => viewer ?? null,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener?.isConnected ? opener : null),
  }));
  const api = $derived(dialog.connect(service, normalizeProps));
  const present = createPresence(
    () => api.open,
    () => [backdrop, positioner],
  );
  // Nothing inside opens an overlay from a control outside it.
  resetTrigger();

  function onKeyDown(event: KeyboardEvent) {
    const next = lightboxKeyIndex(event, index, items.length);
    if (next === undefined) return;
    event.preventDefault();
    onIndexChange?.(next);
  }
</script>

{#if present() && current}
  <Portal>
    <!-- The scrim and the viewer stay shown through their exit animation; Zag would hide them as
         the viewer closes. -->
    <div
      {...api.getBackdropProps()}
      bind:this={backdrop}
      hidden={false}
      class={LIGHTBOX_PARTS.backdrop}
    ></div>
    <div {...api.getPositionerProps()} bind:this={positioner} class={LIGHTBOX_PARTS.positioner}>
      <section
        {...mergeProps(api.getContentProps(), {
          ...rootAttributes(rest),
          class: classes(rootPart("Lightbox"), className),
          style,
          onkeydown: onKeyDown,
        })}
        bind:this={viewer}
        hidden={false}
        aria-describedby={current.caption ? captionId : undefined}
      >
        <div class={LIGHTBOX_PARTS.header}>
          <span class={LIGHTBOX_PARTS.counter}>{index + 1} / {items.length}</span>
          <div class={LIGHTBOX_PARTS.controls}>
            <button
              type="button"
              class={LIGHTBOX_PARTS.zoom}
              aria-pressed={isZoomed}
              onclick={() => (zoomed = isZoomed ? undefined : current.id)}
            >
              {labels().zoom}
            </button>
            <button
              {...api.getCloseTriggerProps()}
              type="button"
              class={LIGHTBOX_PARTS.close}
              aria-label={closeLabel ?? labels().close}
            >
              <Icon icon={x} size="sm" />
            </button>
          </div>
        </div>
        <div class={LIGHTBOX_PARTS.stage}>
          <!-- At an end it only says that it is disabled: the native attribute would drop the
               focus of the person who has just pressed it. -->
          <button
            type="button"
            class={LIGHTBOX_PARTS.prev}
            aria-label={previousLabel ?? labels().previousSlide}
            aria-disabled={first}
            onclick={() => {
              if (!first) onIndexChange?.(index - 1);
            }}
          >
            <Icon icon={chevronLeft} size="sm" />
          </button>
          <!-- Says the next picture as it comes: each is an element of its own. -->
          <div
            class={LIGHTBOX_PARTS.mediaWrap}
            aria-live="polite"
            data-zoomed={isZoomed ? "true" : "false"}
          >
            {#key current.id}
              {#if current.src}
                <img src={current.src} alt={current.alt} class={LIGHTBOX_PARTS.image} />
              {:else}
                <div class={LIGHTBOX_PARTS.placeholder}>{current.alt}</div>
              {/if}
            {/key}
          </div>
          <button
            type="button"
            class={LIGHTBOX_PARTS.next}
            aria-label={nextLabel ?? labels().nextSlide}
            aria-disabled={last}
            onclick={() => {
              if (!last) onIndexChange?.(index + 1);
            }}
          >
            <Icon icon={chevronRight} size="sm" />
          </button>
        </div>
        {#if current.caption}
          <p id={captionId} class={LIGHTBOX_PARTS.caption}>{current.caption}</p>
        {/if}
      </section>
    </div>
  </Portal>
{/if}
