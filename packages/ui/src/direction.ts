import { pageDirection, watchDirection, type WritingDirection } from "@acme/ui-core";
import { type RefObject, useEffect, useLayoutEffect, useState } from "react";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The direction text runs in around the element of `ref`, for Zag, which cannot read it itself. */
export function useDirection(ref: RefObject<HTMLElement | null>): WritingDirection {
  const [direction, setDirection] = useState(pageDirection);
  // Before the browser paints: the first draw had the page's direction.
  useIsomorphicLayoutEffect(() => watchDirection(ref.current, setDirection), [ref]);
  return direction;
}
