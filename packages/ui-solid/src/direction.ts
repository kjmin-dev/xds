import { pageDirection, watchDirection, type WritingDirection } from "@acme/ui-core";
import { type Accessor, createEffect, createSignal } from "solid-js";

/**
 * The direction text runs in around an element, for Zag, which cannot read it itself. Put
 * `directionRef` on the element.
 */
export function createDirection(): {
  direction: Accessor<WritingDirection>;
  directionRef: (element: HTMLElement) => void;
} {
  let element: HTMLElement | undefined;
  const [direction, setDirection] = createSignal(pageDirection());
  // In an effect: the element is in the page only by then.
  createEffect(
    () => {},
    () => watchDirection(element, setDirection),
  );
  return {
    direction,
    directionRef: (next) => {
      element = next;
    },
  };
}
