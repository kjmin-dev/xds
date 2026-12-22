<script module lang="ts">
  import type { LightboxBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { LightboxItem } from "@acme/ui-core";

  export type LightboxProps = LightboxBaseProps &
    RootProps & {
      onIndexChange?: (index: number) => void;
      onOpenChange?: (open: boolean) => void;
    };
</script>

<script lang="ts">
  import { chevronLeft, chevronRight, x } from "@acme/tokens/icons";
  import {
    clampLightboxIndex,
    classes,
    LIGHTBOX_PARTS,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";

  let {
    open,
    items,
    index,
    closeLabel,
    previousLabel,
    nextLabel,
    onIndexChange,
    onOpenChange,
    class: className,
    style,
    ...rest
  }: LightboxProps = $props();

  const labels = useLabels();
  let zoomed = $state(false);
  const safeIndex = $derived(clampLightboxIndex(index, items.length));
  const current = $derived(items[safeIndex]);
  const canPrev = $derived(safeIndex > 0);
  const canNext = $derived(safeIndex < items.length - 1);

  $effect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChange?.(false);
      } else if (event.key === "ArrowLeft" && canPrev) {
        event.preventDefault();
        zoomed = false;
        onIndexChange?.(safeIndex - 1);
      } else if (event.key === "ArrowRight" && canNext) {
        event.preventDefault();
        zoomed = false;
        onIndexChange?.(safeIndex + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
</script>

{#if open && current}
  <Portal>
    <div {...rootAttributes(rest)} class={classes(rootPart("Lightbox"), className)} {style}>
      <div
        class={LIGHTBOX_PARTS.backdrop}
        aria-hidden="true"
        onclick={() => onOpenChange?.(false)}
      ></div>
      <div role="dialog" aria-modal="true" aria-label={current.alt} class={LIGHTBOX_PARTS.dialog}>
        <div class={LIGHTBOX_PARTS.header}>
          <span class={LIGHTBOX_PARTS.counter}>{safeIndex + 1} / {items.length}</span>
          <div class={LIGHTBOX_PARTS.controls}>
            <button
              type="button"
              class={LIGHTBOX_PARTS.zoom}
              aria-pressed={zoomed}
              onclick={() => {
                zoomed = !zoomed;
              }}
            >
              {labels().zoom}
            </button>
            <button
              type="button"
              class={LIGHTBOX_PARTS.close}
              aria-label={closeLabel ?? labels().close}
              onclick={() => onOpenChange?.(false)}
            >
              <Icon icon={x} size="sm" />
            </button>
          </div>
        </div>
        <div class={LIGHTBOX_PARTS.stage}>
          <button
            type="button"
            class={LIGHTBOX_PARTS.prev}
            aria-label={previousLabel ?? labels().previousSlide}
            disabled={!canPrev}
            onclick={() => {
              zoomed = false;
              onIndexChange?.(safeIndex - 1);
            }}
          >
            <Icon icon={chevronLeft} size="sm" />
          </button>
          <div class={LIGHTBOX_PARTS.mediaWrap}>
            {#if current.src}
              <img
                src={current.src}
                alt={current.alt}
                class={LIGHTBOX_PARTS.image}
                data-zoomed={zoomed ? "true" : "false"}
              />
            {:else}
              <div class={LIGHTBOX_PARTS.placeholder} data-zoomed={zoomed ? "true" : "false"}>
                {current.alt}
              </div>
            {/if}
          </div>
          <button
            type="button"
            class={LIGHTBOX_PARTS.next}
            aria-label={nextLabel ?? labels().nextSlide}
            disabled={!canNext}
            onclick={() => {
              zoomed = false;
              onIndexChange?.(safeIndex + 1);
            }}
          >
            <Icon icon={chevronRight} size="sm" />
          </button>
        </div>
        {#if current.caption}
          <p class={LIGHTBOX_PARTS.caption}>{current.caption}</p>
        {/if}
      </div>
    </div>
  </Portal>
{/if}
