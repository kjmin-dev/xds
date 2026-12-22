import { afterAnimations } from "./animation.ts";

/** An item of an Accordion in every framework, short of its body. */
export type AccordionItemBase<Value extends string = string> = {
  value: Value;
  title: string;
  /** A line under the title, shown whether the item is open or not. */
  description?: string;
};

/** Accordion's props in every framework, short of its items and `onChange`. */
export type AccordionBaseProps<Value extends string = string> = {
  /** The values of the open items. */
  expanded: readonly Value[];
  /** Lets several items be open at once. Without it, opening one closes the others. */
  multiple?: boolean;
};

export const ACCORDION_PARTS = {
  /** The title and the description, beside the chevron. */
  text: "flex min-w-0 flex-1 flex-col gap-0.5",
  title: "text-acme-body-strong text-acme-text-primary",
  description: "text-acme-detail text-acme-text-secondary",
  // The trigger is a `group`; the chevron turns over while it is expanded.
  chevron:
    "text-acme-accordion-icon transition-transform duration-(--acme-motion-duration-normal) ease-(--acme-motion-easing-standard) group-aria-expanded:rotate-180 motion-reduce:transition-none",
} as const;

/** Computes the next expanded list after toggling `value`. */
export function toggleAccordionValue<Value extends string>(
  expanded: readonly Value[],
  value: Value,
  multiple = false,
): Value[] {
  if (expanded.includes(value)) return expanded.filter((item) => item !== value);
  return multiple ? [...expanded, value] : [value];
}

/**
 * Opens or closes an item's panel (`.acme-accordion__panel`): the stylesheet transitions its grid
 * row (`0fr` ↔ `1fr`) and opacity on `[data-state="open"]`, avoiding synchronous `scrollHeight`
 * measurements and `height` animation reflows. It is hidden only once it has finished closing,
 * with `hidden="until-found"`, so the browser's find in page still opens it. Call it on every
 * change of `open`, with `animate` false the first time, when there is nothing to move from.
 * Returns the function that stops the change from settling: call it before the next change,
 * which takes over.
 */
export function setPanelOpen(panel: HTMLElement, open: boolean, animate: boolean): () => void {
  if (!animate) {
    if (open) panel.removeAttribute("hidden");
    else panel.setAttribute("hidden", "until-found");
    return () => {};
  }
  if (open) {
    panel.removeAttribute("hidden");
    return () => {};
  }
  return afterAnimations([panel], () => panel.setAttribute("hidden", "until-found"));
}
