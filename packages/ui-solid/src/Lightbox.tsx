import { chevronLeft, chevronRight, x } from "@acme/tokens/icons";
import {
  captureFocusOrigin,
  clampLightboxIndex,
  classes,
  dialogMachine,
  LIGHTBOX_PARTS,
  type LightboxBaseProps,
  leaveEscapeToFields,
  lightboxKeyIndex,
  rootPart,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createSignal, createUniqueId, onSettled, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { TriggerContext } from "./trigger.ts";
import { withStyle } from "./zag-style.ts";

export type { LightboxItem } from "@acme/ui-core";

export type LightboxProps = LightboxBaseProps &
  RootProps & {
    onIndexChange?: (index: number) => void;
    /** Called with false on Escape, on a press beside the viewer and by its close control. */
    onOpenChange?: (open: boolean) => void;
  };

const ROOT = rootPart("Lightbox");

/**
 * A viewer over the whole window for pictures, one at a time. It is a modal dialog named by the
 * picture's `alt`. The controls and the arrow keys go through the items and stop at both ends.
 *
 * Its `class` and `style` are the viewer's, not the scrim's.
 */
export function Lightbox(props: LightboxProps) {
  const labels = useLabels();
  const id = createUniqueId();
  const captionId = `${id}-caption`;
  let backdrop: HTMLDivElement | undefined;
  let positioner: HTMLDivElement | undefined;
  let viewer: HTMLElement | undefined;
  let opener: HTMLElement | null = null;
  let wasOpen = false;
  // The item that is zoomed, so that another one never starts so.
  const [zoomed, setZoomed] = createSignal<string>();

  const index = createMemo(() => clampLightboxIndex(props.index, props.items.length));
  const current = createMemo(() => props.items[index()]);
  const shown = createMemo(() => props.open && current() !== undefined);
  const first = () => index() === 0;
  const last = () => index() >= props.items.length - 1;
  const isZoomed = () => zoomed() !== undefined && zoomed() === current()?.id;

  onSettled(() => {
    trackPointerFocus();
  });
  createEffect(shown, (isOpen) => {
    if (isOpen && !wasOpen) opener = captureFocusOrigin(viewer);
    if (isOpen) setZoomed(undefined);
    wasOpen = isOpen;
  });
  const service = useMachine(dialogMachine, () => ({
    id,
    // The app's id goes on the viewer, where Zag looks for it by this one.
    ids: { content: props.id },
    "aria-label": current()?.alt,
    open: shown(),
    onOpenChange: (details: dialog.OpenChangeDetails) => {
      if (!details.open) props.onOpenChange?.(false);
    },
    dismissable: leaveEscapeToFields,
    // The viewer itself: a screen reader then reads what the picture is, and the arrow keys work.
    initialFocusEl: () => viewer ?? null,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener?.isConnected ? opener : null),
  }));
  const api = createMemo(() => dialog.connect(service, normalizeProps));
  const contentProps = withStyle(
    () => api().getContentProps(),
    () => props.style,
    rootAttributes(props),
  );
  const present = createPresence(
    () => api().open,
    () => [backdrop, positioner],
  );

  return (
    <Show when={present() && current() !== undefined}>
      <Portal>
        {/* Nothing inside opens an overlay from a control outside it. */}
        <TriggerContext value={null}>
          {/* The scrim and the viewer stay shown through their exit animation; Zag would hide
              them as the viewer closes. */}
          <div
            {...api().getBackdropProps()}
            ref={(element) => (backdrop = element)}
            hidden={false}
            class={LIGHTBOX_PARTS.backdrop}
          />
          <div
            {...api().getPositionerProps()}
            ref={(element) => (positioner = element)}
            class={LIGHTBOX_PARTS.positioner}
          >
            {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a dialog, by the role among Zag's props */}
            <section
              {...contentProps}
              ref={(element) => (viewer = element)}
              hidden={false}
              aria-describedby={current()?.caption ? captionId : undefined}
              class={classes(ROOT, props.class)}
              onKeyDown={(event) => {
                const next = lightboxKeyIndex(event, index(), props.items.length);
                if (next === undefined) return;
                event.preventDefault();
                props.onIndexChange?.(next);
              }}
            >
              <div class={LIGHTBOX_PARTS.header}>
                <span class={LIGHTBOX_PARTS.counter}>
                  {index() + 1} / {props.items.length}
                </span>
                <div class={LIGHTBOX_PARTS.controls}>
                  <button
                    type="button"
                    class={LIGHTBOX_PARTS.zoom}
                    aria-pressed={isZoomed() ? "true" : "false"}
                    onClick={() => setZoomed(isZoomed() ? undefined : current()?.id)}
                  >
                    {labels().zoom}
                  </button>
                  <button
                    {...api().getCloseTriggerProps()}
                    type="button"
                    class={LIGHTBOX_PARTS.close}
                    aria-label={props.closeLabel ?? labels().close}
                  >
                    <Icon icon={x} size="sm" />
                  </button>
                </div>
              </div>
              <div class={LIGHTBOX_PARTS.stage}>
                {/* At an end it only says that it is disabled: the native attribute would drop the
                    focus of the person who has just pressed it. */}
                <button
                  type="button"
                  class={LIGHTBOX_PARTS.prev}
                  aria-label={props.previousLabel ?? labels().previousSlide}
                  aria-disabled={first() ? "true" : "false"}
                  onClick={() => {
                    if (!first()) props.onIndexChange?.(index() - 1);
                  }}
                >
                  <Icon icon={chevronLeft} size="sm" />
                </button>
                {/* Says the next picture as it comes: each is an element of its own. */}
                <div
                  class={LIGHTBOX_PARTS.mediaWrap}
                  aria-live="polite"
                  data-zoomed={isZoomed() ? "true" : "false"}
                >
                  <Show when={current()} keyed>
                    {(item) =>
                      item.src ? (
                        <img src={item.src} alt={item.alt} class={LIGHTBOX_PARTS.image} />
                      ) : (
                        <div class={LIGHTBOX_PARTS.placeholder}>{item.alt}</div>
                      )
                    }
                  </Show>
                </div>
                <button
                  type="button"
                  class={LIGHTBOX_PARTS.next}
                  aria-label={props.nextLabel ?? labels().nextSlide}
                  aria-disabled={last() ? "true" : "false"}
                  onClick={() => {
                    if (!last()) props.onIndexChange?.(index() + 1);
                  }}
                >
                  <Icon icon={chevronRight} size="sm" />
                </button>
              </div>
              <Show when={current()?.caption}>
                {(caption) => (
                  <p id={captionId} class={LIGHTBOX_PARTS.caption}>
                    {caption()}
                  </p>
                )}
              </Show>
            </section>
          </div>
        </TriggerContext>
      </Portal>
    </Show>
  );
}
