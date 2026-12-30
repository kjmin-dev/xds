import { motion } from "@acme/tokens";
import {
  classes,
  readCssMs,
  rootAttributes,
  rootPart,
  TOAST_PARTS,
  type ToastBaseProps,
  toastMark,
} from "@acme/ui-core";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { ToastTone } from "@acme/ui-core";

export type ToastProps = ToastBaseProps &
  RootProps & {
    /** Called when the time is up and after the action. Set `open` to false in it. */
    onClose: () => void;
  };

/**
 * A short message about what just happened, which leaves on its own. It sits at the bottom
 * center of the window, above everything else, and is announced politely without taking
 * focus. The time does not run while the pointer is over it or focus is inside it.
 *
 * Do not put the only way to do something in a toast: it is gone in a few seconds.
 */
export function Toast(props: ToastProps) {
  const defaults = useDefaults("Toast");
  const { open, onClose, message, action, duration, className, style } = props;
  const mark = toastMark(props.tone ?? defaults.tone);
  const region = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = hovered || focused;
  // The timer must not start over because the app handed over a new function on a render.
  const close = useEffectEvent(onClose);

  // The region is in the top layer for as long as the component is mounted, empty or not: a
  // screen reader only announces what is added to a region it already knows.
  useEffect(() => {
    const element = region.current;
    if (!element?.showPopover) return;
    element.showPopover();
    return () => {
      if (element.isConnected && element.matches(":popover-open")) element.hidePopover();
    };
  }, []);

  useEffect(() => {
    // A toast that closed under the pointer gets no event to say that the pointer left.
    if (!open) {
      setHovered(false);
      setFocused(false);
    }
    const ms =
      duration ?? readCssMs(region.current, "--acme-motion-duration-toast", motion.duration.toast);
    if (!open || held || ms <= 0) return;
    const timer = setTimeout(() => close(), ms);
    return () => clearTimeout(timer);
  }, [open, held, duration, message]);

  return (
    <div
      ref={region}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      popover="manual"
      className={TOAST_PARTS.region}
    >
      {open && (
        // No role: hover and focus only pause the timer, and the action inside is a real button.
        // The root: the region around it only places it, and spans the window.
        <div
          {...rootAttributes(props)}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className={classes(rootPart("Toast"), TOAST_PARTS.toast, className)}
          style={style}
        >
          {mark && (
            <svg viewBox="0 0 24 24" aria-hidden="true" className={mark.class}>
              <path fill="currentColor" d={mark.d} />
            </svg>
          )}
          <span className={TOAST_PARTS.message}>{message}</span>
          {action && (
            <button
              type="button"
              onClick={() => {
                action.onPress();
                onClose();
              }}
              className={TOAST_PARTS.action}
            >
              {action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
