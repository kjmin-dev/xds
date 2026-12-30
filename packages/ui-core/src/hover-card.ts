import { motion, space } from "@acme/tokens";
import { isInNestedLayer } from "@zag-js/dom-query/dismissable";
import { trackInteractOutside } from "@zag-js/dom-query/interact-outside";
import { readCssMs, readCssPx } from "./theme-scope.ts";

export type HoverCardBaseProps = {
  placement?: "top" | "bottom";
  open?: boolean;
  defaultOpen?: boolean;
  openDelay?: number;
  closeDelay?: number;
};

// On the trigger, with the id of its card. `aria-controls` is there only while the card is open,
// and a card that is going still has the focus to give back.
const HOVER_CARD_TRIGGER = "data-hover-card";

/** What the trigger says of its card, whose id is `contentId`. */
export function hoverCardTriggerProps(contentId: string, open: boolean) {
  return {
    [HOVER_CARD_TRIGGER]: contentId,
    // While the card is closed there is no surface to point at.
    "aria-controls": open ? contentId : undefined,
  };
}

/** The control that opens the card whose surface has the id `cardId`. */
function hoverCardTrigger(cardId: string): HTMLElement | null {
  return document.querySelector(`[${HOVER_CARD_TRIGGER}="${CSS.escape(cardId)}"]`);
}

/** Both delays are milliseconds, using the active theme when omitted. */
export function hoverCardOptions(
  props: HoverCardBaseProps,
  contentId: string,
  change: (open: boolean) => void,
) {
  return {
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
        hoverCardTrigger(contentId)?.focus();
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

/**
 * While the card is open: closes it as the focus goes to a control that is neither its trigger
 * nor inside it. Zag keeps a card open then, and tells nobody. Returns what stops it.
 */
export function closeHoverCardWithFocus(contentId: string, close: () => void): () => void {
  const surface = () => document.getElementById(contentId);
  return trackInteractOutside(surface, {
    // A frame later, once the card is drawn.
    defer: true,
    exclude: (target) => {
      const trigger = hoverCardTrigger(contentId);
      if (trigger?.contains(target) || isInNestedLayer(surface(), target)) return true;
      // A dialog that a control in the card opened: Zag has no way to say that it is the card's.
      const dialog = target.closest("[data-dialog-content]");
      return dialog !== null && !dialog.contains(trigger);
    },
    onInteractOutside: ({ type }) => {
      // Zag sees to a press.
      if (type === "focus") close();
    },
  });
}

// Whatever Tab can stop on, before what is disabled, hidden or taken out of the order is left out.
const TAB_STOP =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, [tabindex], [contenteditable]:not([contenteditable="false"])';

/** Tab stops on a group of radios once, on the checked one. */
function isPassedOverRadio(element: HTMLElement): boolean {
  if (!(element instanceof HTMLInputElement) || element.type !== "radio") return false;
  if (element.checked || element.name === "") return false;
  const radios = (element.form ?? document).querySelectorAll<HTMLInputElement>(
    `input[type="radio"][name="${CSS.escape(element.name)}"]:checked`,
  );
  return [...radios].some((radio) => radio.form === element.form);
}

function isTabStop(element: HTMLElement): boolean {
  return (
    element.tabIndex >= 0 &&
    !element.matches(":disabled") &&
    element.closest("[inert]") === null &&
    element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility === "visible" &&
    !isPassedOverRadio(element)
  );
}

function tabStops(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TAB_STOP)].filter(isTabStop);
}

/** The first stop after `trigger` in the document, not counting what `card` holds. */
function tabStopAfter(trigger: HTMLElement, card: HTMLElement): HTMLElement | undefined {
  // Read in document order and tested only from the trigger on: a page may hold thousands.
  for (const element of document.querySelectorAll<HTMLElement>(TAB_STOP)) {
    const position = trigger.compareDocumentPosition(element);
    if (
      position & Node.DOCUMENT_POSITION_FOLLOWING &&
      !(position & Node.DOCUMENT_POSITION_CONTAINED_BY) &&
      !card.contains(element) &&
      isTabStop(element)
    )
      return element;
  }
  return undefined;
}

type TabKey = {
  key: string;
  shiftKey: boolean;
  defaultPrevented: boolean;
  currentTarget: EventTarget | null;
  preventDefault(): void;
};

/**
 * For the trigger's `keydown`. The card is drawn under the document body, after everything else
 * on the page, but in tab order it follows its trigger: Tab on the trigger goes to the first
 * stop in the open card.
 */
export function enterHoverCard(event: TabKey) {
  if (event.key !== "Tab" || event.shiftKey || event.defaultPrevented) return;
  if (!(event.currentTarget instanceof HTMLElement)) return;
  const id = event.currentTarget.getAttribute(HOVER_CARD_TRIGGER);
  const card = id ? document.getElementById(id) : null;
  const first = card ? tabStops(card)[0] : undefined;
  if (first) {
    event.preventDefault();
    first.focus();
  }
}

/**
 * For the card's `keydown`, the other half of `enterHoverCard`: Shift+Tab on the card's first
 * stop goes back to the trigger, and Tab on its last goes to what follows the trigger on the
 * page, as if the card were drawn right after it. The browser would take the first to the last
 * control of the page and the second out of the document.
 */
export function leaveHoverCard(event: TabKey) {
  if (event.key !== "Tab" || event.defaultPrevented) return;
  const card = event.currentTarget;
  if (!(card instanceof HTMLElement) || card.id === "") return;
  const trigger = hoverCardTrigger(card.id);
  if (!trigger) return;
  const stops = tabStops(card);
  const focused = document.activeElement;
  // The card itself takes the focus from a press on what it holds beside its controls.
  const edge = event.shiftKey ? stops[0] : stops.at(-1);
  if (focused !== edge && !(focused === card && (event.shiftKey || stops.length === 0))) return;
  // Nothing follows the trigger: the browser leaves the page, as it would from the trigger.
  const next = event.shiftKey ? trigger : tabStopAfter(trigger, card);
  if (!next) return;
  event.preventDefault();
  next.focus();
}
