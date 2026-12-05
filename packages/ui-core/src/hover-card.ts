import { motion, space } from "@acme/tokens";
import { readCssMs, readCssPx } from "./theme-scope.ts";

export type HoverCardBaseProps = {
  placement?: "top" | "bottom";
  open?: boolean;
  defaultOpen?: boolean;
  openDelay?: number;
  closeDelay?: number;
};

/** Both delays are milliseconds, using the active theme when omitted. */
export function hoverCardOptions(
  props: HoverCardBaseProps,
  contentId: string,
  change: (open: boolean) => void,
) {
  return {
    onFocusOutside: () => change(false),
    onOpenChange: (details: { open: boolean; reason?: string | undefined }) => {
      const surface = document.getElementById(contentId);
      if (details.reason === "trigger-blur") {
        // Focus enters the portal after the trigger blurs.
        queueMicrotask(() => {
          if (!surface?.contains(document.activeElement)) change(false);
        });
        return;
      }
      if (details.reason === "escape-key" && surface?.contains(document.activeElement)) {
        document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(contentId)}"]`)?.focus();
      }
      change(details.open);
    },
    openDelay:
      props.openDelay ??
      readCssMs(null, "--acme-motion-duration-tooltip-delay", motion.duration.tooltipDelay),
    closeDelay:
      props.closeDelay ?? readCssMs(null, "--acme-motion-duration-fast", motion.duration.fast),
    positioning: {
      placement: props.placement ?? "bottom",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
  };
}

/** In tab order the portal follows the trigger, even though it lives under the document body. */
export function enterHoverCard(event: {
  key: string;
  shiftKey: boolean;
  currentTarget: EventTarget | null;
  preventDefault(): void;
}) {
  if (event.key !== "Tab" || event.shiftKey || !(event.currentTarget instanceof HTMLElement))
    return;
  const id = event.currentTarget.getAttribute("aria-controls");
  const first =
    id &&
    document
      .getElementById(id)
      ?.querySelector<HTMLElement>(
        'button:enabled, a[href], input:enabled, select:enabled, textarea:enabled, [tabindex="0"]',
      );
  if (first) {
    event.preventDefault();
    first.focus();
  }
}
