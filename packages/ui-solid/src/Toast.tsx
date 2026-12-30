import { motion } from "@acme/tokens";
import {
  classes,
  readCssMs,
  rootPart,
  TOAST_PARTS,
  type ToastBaseProps,
  toastMark,
} from "@acme/ui-core";
import { createEffect, createSignal, onSettled, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { ToastTone } from "@acme/ui-core";

export type ToastProps = ToastBaseProps &
  RootProps & {
    /** Called when the time is up and after the action. Set `open` to false in it. */
    onClose: () => void;
  };

const ROOT = rootPart("Toast");

/**
 * A short message about what just happened, which leaves on its own. It sits at the bottom
 * center of the window, above everything else, and is announced politely without taking
 * focus. The time does not run while the pointer is over it or focus is inside it.
 *
 * Do not put the only way to do something in a toast: it is gone in a few seconds.
 *
 * Its `class` and `style` are the toast's surface's, which is in the page only while it is open.
 */
export function Toast(props: ToastProps) {
  const defaults = useDefaults("Toast");
  let region!: HTMLDivElement;
  // The toast the pointer is over and the one focus is in. A toast that closed under the
  // pointer gets no event to say that the pointer left, so only one still in the page counts.
  const [hovered, setHovered] = createSignal<Element>();
  const [focused, setFocused] = createSignal<Element>();
  const inPage = (toast: Element | undefined) => toast?.isConnected === true;

  // The region is in the top layer for as long as the component is mounted, empty or not: a
  // screen reader only announces what is added to a region it already knows.
  onSettled(() => {
    if (!region.showPopover) return;
    region.showPopover();
    return () => {
      if (region.isConnected && region.matches(":popover-open")) region.hidePopover();
    };
  });

  createEffect(
    () => ({
      open: props.open,
      held: inPage(hovered()) || inPage(focused()),
      duration: props.duration,
      message: props.message,
    }),
    ({ open, held, duration }) => {
      const ms =
        duration ?? readCssMs(region, "--acme-motion-duration-toast", motion.duration.toast);
      if (!open || held || ms <= 0) return;
      // `props.onClose` is read when the time is up, so a new function does not restart it.
      const timer = setTimeout(() => props.onClose(), ms);
      return () => clearTimeout(timer);
    },
  );

  return (
    <div
      ref={(element) => (region = element)}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      popover="manual"
      class={TOAST_PARTS.region}
    >
      <Show when={props.open}>
        {/* Hover and focus only pause the timer; the action inside is a real button. */}
        <div
          {...rootAttributes(props)}
          onPointerEnter={(event) => setHovered(event.currentTarget)}
          onPointerLeave={() => setHovered(undefined)}
          onFocusIn={(event) => setFocused(event.currentTarget)}
          onFocusOut={() => setFocused(undefined)}
          // The root is the toast, not the region around it: the region is see-through and
          // spans the window, so a class or a style for the toast means the surface.
          class={classes(ROOT, TOAST_PARTS.toast, props.class)}
          style={props.style}
        >
          <Show when={toastMark(props.tone ?? defaults().tone)}>
            {(mark) => (
              <svg viewBox="0 0 24 24" aria-hidden="true" class={mark().class}>
                <path fill="currentColor" d={mark().d} />
              </svg>
            )}
          </Show>
          <span class={TOAST_PARTS.message}>{props.message}</span>
          <Show when={props.action}>
            {(action) => (
              <button
                type="button"
                onClick={() => {
                  action().onPress();
                  props.onClose();
                }}
                class={TOAST_PARTS.action}
              >
                {action().label}
              </button>
            )}
          </Show>
        </div>
      </Show>
    </div>
  );
}
