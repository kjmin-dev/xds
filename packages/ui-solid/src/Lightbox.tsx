import { chevronLeft, chevronRight, x } from "@acme/tokens/icons";
import {
  clampLightboxIndex,
  classes,
  LIGHTBOX_PARTS,
  type LightboxBaseProps,
  rootPart,
} from "@acme/ui-core";
import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { LightboxItem } from "@acme/ui-core";

export type LightboxProps = LightboxBaseProps &
  RootProps & {
    onIndexChange?: (index: number) => void;
    onOpenChange?: (open: boolean) => void;
  };

const ROOT = rootPart("Lightbox");

export function Lightbox(props: LightboxProps) {
  const labels = useLabels();
  const [zoomed, setZoomed] = createSignal(false);
  const safeIndex = () => clampLightboxIndex(props.index, props.items.length);
  const current = () => props.items[safeIndex()];
  const canPrev = () => safeIndex() > 0;
  const canNext = () => safeIndex() < props.items.length - 1;

  createEffect(
    () => [props.open, safeIndex(), props.items.length] as const,
    ([isOpen, idx, len]) => {
      if (!isOpen) return;
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault();
          props.onOpenChange?.(false);
        } else if (event.key === "ArrowLeft" && idx > 0) {
          event.preventDefault();
          setZoomed(false);
          props.onIndexChange?.(idx - 1);
        } else if (event.key === "ArrowRight" && idx < len - 1) {
          event.preventDefault();
          setZoomed(false);
          props.onIndexChange?.(idx + 1);
        }
      };
      window.addEventListener("keydown", onKeyDown);
      onCleanup(() => window.removeEventListener("keydown", onKeyDown));
    },
  );

  return (
    <Show when={props.open && current()}>
      {(item) => (
        <Portal>
          <div {...rootAttributes(props)} class={classes(ROOT, props.class)} style={props.style}>
            <div
              class={LIGHTBOX_PARTS.backdrop}
              aria-hidden="true"
              onClick={() => props.onOpenChange?.(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={item().alt}
              class={LIGHTBOX_PARTS.dialog}
            >
              <div class={LIGHTBOX_PARTS.header}>
                <span class={LIGHTBOX_PARTS.counter}>
                  {safeIndex() + 1} / {props.items.length}
                </span>
                <div class={LIGHTBOX_PARTS.controls}>
                  <button
                    type="button"
                    class={LIGHTBOX_PARTS.zoom}
                    aria-pressed={zoomed() ? "true" : "false"}
                    onClick={() => setZoomed((prev) => !prev)}
                  >
                    {labels().zoom}
                  </button>
                  <button
                    type="button"
                    class={LIGHTBOX_PARTS.close}
                    aria-label={props.closeLabel ?? labels().close}
                    onClick={() => props.onOpenChange?.(false)}
                  >
                    <Icon icon={x} size="sm" />
                  </button>
                </div>
              </div>
              <div class={LIGHTBOX_PARTS.stage}>
                <button
                  type="button"
                  class={LIGHTBOX_PARTS.prev}
                  aria-label={props.previousLabel ?? labels().previousSlide}
                  disabled={!canPrev()}
                  onClick={() => {
                    setZoomed(false);
                    props.onIndexChange?.(safeIndex() - 1);
                  }}
                >
                  <Icon icon={chevronLeft} size="sm" />
                </button>
                <div class={LIGHTBOX_PARTS.mediaWrap}>
                  <Show
                    when={item().src}
                    fallback={
                      <div
                        class={LIGHTBOX_PARTS.placeholder}
                        data-zoomed={zoomed() ? "true" : "false"}
                      >
                        {item().alt}
                      </div>
                    }
                  >
                    {(src) => (
                      <img
                        src={src()}
                        alt={item().alt}
                        class={LIGHTBOX_PARTS.image}
                        data-zoomed={zoomed() ? "true" : "false"}
                      />
                    )}
                  </Show>
                </div>
                <button
                  type="button"
                  class={LIGHTBOX_PARTS.next}
                  aria-label={props.nextLabel ?? labels().nextSlide}
                  disabled={!canNext()}
                  onClick={() => {
                    setZoomed(false);
                    props.onIndexChange?.(safeIndex() + 1);
                  }}
                >
                  <Icon icon={chevronRight} size="sm" />
                </button>
              </div>
              <Show when={item().caption}>
                {(caption) => <p class={LIGHTBOX_PARTS.caption}>{caption()}</p>}
              </Show>
            </div>
          </div>
        </Portal>
      )}
    </Show>
  );
}
