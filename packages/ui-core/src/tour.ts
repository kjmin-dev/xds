import { space } from "@acme/tokens";
import { readCssPx } from "./theme-scope.ts";

export type TourStep = {
  id: string;
  title: string;
  description: string;
  /** The `id` of the element of the page the step is about. Without one the card is in the middle. */
  target?: string;
};

export type TourBaseProps = {
  /** Whether the tour is shown. It never closes itself: this decides. */
  open: boolean;
  steps: readonly TourStep[];
  currentStep?: number;
  skipLabel?: string;
  previousLabel?: string;
  nextLabel?: string;
  finishLabel?: string;
};

export const TOUR_PARTS = {
  root: "acme-tour",
  backdrop: "acme-tour__backdrop",
  light: "acme-tour__light",
  positioner: "acme-tour__positioner",
  place: "acme-tour__place",
  header: "acme-tour__header",
  title: "acme-tour__title",
  counter: "acme-tour__counter",
  description: "acme-tour__description",
  footer: "acme-tour__footer",
  skip: "acme-tour__skip",
  nav: "acme-tour__nav",
  previous: "acme-tour__previous",
  next: "acme-tour__next",
  finish: "acme-tour__finish",
} as const;

export function clampTourStep(step: number | undefined, total: number): number {
  if (total <= 0) return 0;
  const n = step ?? 0;
  return Math.max(0, Math.min(Math.trunc(n), total - 1));
}

/** A box in the window, in pixels from its top left corner. */
export type TourBox = { x: number; y: number; width: number; height: number };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * Where the card goes beside the lit part of the window: under it, or over it where only that
 * side has the room, and where neither has, on the side with more. It stays inside `within` in
 * any case. Without a lit part it is in the middle.
 */
export function placeTourCard(
  card: { width: number; height: number },
  within: TourBox,
  lit: TourBox | undefined,
  gap: number,
): { x: number; y: number; side: "below" | "above" | "middle" } {
  const right = Math.max(within.x, within.x + within.width - card.width);
  const lowest = Math.max(within.y, within.y + within.height - card.height);
  if (!lit) return { x: (within.x + right) / 2, y: (within.y + lowest) / 2, side: "middle" };
  const under = lit.y + lit.height + gap;
  const over = lit.y - gap - card.height;
  const roomUnder = within.y + within.height - under;
  const roomOver = lit.y - gap - within.y;
  const below = card.height <= roomUnder || (card.height > roomOver && roomUnder >= roomOver);
  return {
    x: clamp(lit.x + (lit.width - card.width) / 2, within.x, right),
    y: clamp(below ? under : over, within.y, lowest),
    side: below ? "below" : "above",
  };
}

/**
 * Lights the element with the id `target` and keeps the card beside it, for one step of a tour:
 * the frameworks call it as the tour opens and with each step, and what it returns as either
 * ends. `place` holds the card and `light` is the hole in the scrim; it writes their places on
 * the elements, so following the page draws nothing again.
 *
 * It looks at the page once a frame while the tour is open. A target moves for more reasons than
 * a scroll or a resize: a picture above it loads, a panel around it animates, or it comes on the
 * page only after the step has. No listener hears them all.
 */
export function followTourTarget(
  target: string | undefined,
  place: HTMLElement,
  light: HTMLElement,
): () => void {
  const card = place.firstElementChild;
  // With each step the focus goes to the card itself, so that a screen reader reads the step's
  // title and text. As the tour opens it is not in the card yet, and the dialog puts it there.
  if (card instanceof HTMLElement && card.contains(document.activeElement))
    card.focus({ preventScroll: true });
  const room = readCssPx(null, "--acme-space-1", space[1]);
  const gap = readCssPx(null, "--acme-space-2", space[2]);
  const margin = readCssPx(null, "--acme-space-4", space[4]);
  let shown: Element | undefined;
  let written = "";
  let frame = 0;
  const update = () => {
    const { clientWidth, clientHeight } = document.documentElement;
    const element = target === undefined ? null : document.getElementById(target);
    // An element that is not drawn has no box.
    const found = element !== null && element.getClientRects().length > 0;
    if (found && element !== shown) {
      shown = element;
      const box = element.getBoundingClientRect();
      // To the middle of the window, which leaves the card a side; not at all where all of it is
      // in sight. An element of a list that scrolls by itself may be out of sight inside it.
      if (
        box.top < margin ||
        box.left < 0 ||
        box.bottom > clientHeight - margin ||
        box.right > clientWidth ||
        !isUncovered(element, box)
      )
        element.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    }
    const box = found ? element.getBoundingClientRect() : undefined;
    const lit = box && {
      x: box.x - room,
      y: box.y - room,
      width: box.width + 2 * room,
      height: box.height + 2 * room,
    };
    // Laid out, and not as the card's enter animation scales it.
    const { offsetWidth: width, offsetHeight: height } = place;
    const within = {
      x: margin,
      y: margin,
      width: clientWidth - 2 * margin,
      height: clientHeight - 2 * margin,
    };
    const at = placeTourCard({ width, height }, within, lit, gap);
    const next = JSON.stringify([at, lit]);
    if (next === written) return;
    written = next;
    place.style.left = `${at.x}px`;
    place.style.top = `${at.y}px`;
    place.dataset.side = at.side;
    light.toggleAttribute("data-lit", lit !== undefined);
    if (!lit) return;
    light.style.left = `${lit.x}px`;
    light.style.top = `${lit.y}px`;
    light.style.width = `${lit.width}px`;
    light.style.height = `${lit.height}px`;
  };
  const follow = () => {
    update();
    frame = requestAnimationFrame(follow);
  };
  follow();
  return () => cancelAnimationFrame(frame);
}

/** Whether no box around the element that scrolls by itself has cut it off. */
function isUncovered(element: Element, box: DOMRect): boolean {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (parent === document.body || parent === document.documentElement) break;
    const { overflowX, overflowY } = getComputedStyle(parent);
    if (!/auto|scroll|hidden/.test(`${overflowX} ${overflowY}`)) continue;
    const frame = parent.getBoundingClientRect();
    if (box.top < frame.top || box.bottom > frame.bottom) return false;
    if (box.left < frame.left || box.right > frame.right) return false;
  }
  return true;
}
