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
  rootAttributes,
  rootPart,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
import { TriggerContext } from "./trigger.ts";

export type { LightboxItem } from "@acme/ui-core";

/** `className` and `style` are for the viewer itself, not for the scrim around it. */
export type LightboxProps = LightboxBaseProps &
  RootProps & {
    onIndexChange?: (index: number) => void;
    /** Called with false on Escape, on a press beside the viewer and by its close control. */
    onOpenChange?: (open: boolean) => void;
  };

/**
 * A viewer over the whole window for pictures, one at a time. It is a modal dialog named by the
 * picture's `alt`. The controls and the arrow keys go through the items and stop at both ends.
 */
export function Lightbox(props: LightboxProps) {
  const {
    open,
    items,
    closeLabel,
    previousLabel,
    nextLabel,
    onIndexChange,
    onOpenChange,
    className,
    style,
  } = props;
  const labels = useLabels();
  const id = useId();
  const captionId = `${id}-caption`;
  const backdrop = useRef<HTMLDivElement>(null);
  const positioner = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  // The item that is zoomed, so that another one never starts so.
  const [zoomed, setZoomed] = useState<string>();

  const index = clampLightboxIndex(props.index, items.length);
  const current = items[index];
  const shown = open && current !== undefined;
  const [first, last] = [index === 0, index >= items.length - 1];

  useEffect(() => {
    trackPointerFocus();
  }, []);
  useLayoutEffect(() => {
    if (shown && !wasOpen.current) opener.current = captureFocusOrigin(viewer.current);
    wasOpen.current = shown;
  }, [shown]);
  const service = useMachine(dialogMachine, {
    id,
    // The viewer's id is the app's when it gives one, and what points at the viewer follows it.
    ids: { content: props.id },
    "aria-label": current?.alt,
    open: shown,
    onOpenChange: (details) => {
      if (!details.open) onOpenChange?.(false);
    },
    dismissable: leaveEscapeToFields,
    // The viewer itself: a screen reader then reads what the picture is, and the arrow keys work.
    initialFocusEl: () => viewer.current,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener.current?.isConnected ? opener.current : null),
  });
  const api = dialog.connect(service, normalizeProps);
  const present = usePresence(api.open, () => [backdrop.current, positioner.current]);
  if (!present && zoomed !== undefined) setZoomed(undefined);

  if (!present || !current) return null;
  const isZoomed = zoomed === current.id;
  return (
    <Portal>
      {/* Nothing inside opens an overlay from a control outside it. */}
      <TriggerContext value={null}>
        {/* The scrim and the viewer stay shown through their exit animation; Zag would hide them
          as the viewer closes. */}
        <div
          {...api.getBackdropProps()}
          ref={backdrop}
          hidden={false}
          className={LIGHTBOX_PARTS.backdrop}
        />
        <div {...api.getPositionerProps()} ref={positioner} className={LIGHTBOX_PARTS.positioner}>
          <section
            {...mergeProps(api.getContentProps(), {
              ...rootAttributes(props),
              className: classes(rootPart("Lightbox"), className),
              style,
              onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
                const next = lightboxKeyIndex(event, index, items.length);
                if (next === undefined) return;
                event.preventDefault();
                onIndexChange?.(next);
              },
            })}
            ref={viewer}
            hidden={false}
            aria-describedby={current.caption ? captionId : undefined}
          >
            <div className={LIGHTBOX_PARTS.header}>
              <span className={LIGHTBOX_PARTS.counter}>
                {index + 1} / {items.length}
              </span>
              <div className={LIGHTBOX_PARTS.controls}>
                <button
                  type="button"
                  className={LIGHTBOX_PARTS.zoom}
                  aria-pressed={isZoomed}
                  onClick={() => setZoomed(isZoomed ? undefined : current.id)}
                >
                  {labels.zoom}
                </button>
                <button
                  {...api.getCloseTriggerProps()}
                  type="button"
                  className={LIGHTBOX_PARTS.close}
                  aria-label={closeLabel ?? labels.close}
                >
                  <Icon icon={x} size="sm" />
                </button>
              </div>
            </div>
            <div className={LIGHTBOX_PARTS.stage}>
              {/* At an end it only says that it is disabled: the native attribute would drop the
                focus of the person who has just pressed it. */}
              <button
                type="button"
                className={LIGHTBOX_PARTS.prev}
                aria-label={previousLabel ?? labels.previousSlide}
                aria-disabled={first}
                onClick={() => {
                  if (!first) onIndexChange?.(index - 1);
                }}
              >
                <Icon icon={chevronLeft} size="sm" />
              </button>
              {/* Says the next picture as it comes: each is an element of its own. */}
              <div className={LIGHTBOX_PARTS.mediaWrap} aria-live="polite" data-zoomed={isZoomed}>
                {current.src ? (
                  <img
                    key={current.id}
                    src={current.src}
                    alt={current.alt}
                    className={LIGHTBOX_PARTS.image}
                  />
                ) : (
                  <div key={current.id} className={LIGHTBOX_PARTS.placeholder}>
                    {current.alt}
                  </div>
                )}
              </div>
              <button
                type="button"
                className={LIGHTBOX_PARTS.next}
                aria-label={nextLabel ?? labels.nextSlide}
                aria-disabled={last}
                onClick={() => {
                  if (!last) onIndexChange?.(index + 1);
                }}
              >
                <Icon icon={chevronRight} size="sm" />
              </button>
            </div>
            {current.caption && (
              <p id={captionId} className={LIGHTBOX_PARTS.caption}>
                {current.caption}
              </p>
            )}
          </section>
        </div>
      </TriggerContext>
    </Portal>
  );
}
