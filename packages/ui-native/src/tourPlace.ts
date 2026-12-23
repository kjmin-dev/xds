/** A box on the screen, in points from its top left corner. */
export type Box = { x: number; y: number; width: number; height: number };

/** Where a Tour's card goes, and the side of the target it is on. */
export type CardPlace = { x: number; y: number; side: "below" | "above" | "middle" };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** The part of the screen a step lights: its target with some room around it. */
export function litBox(target: Box, room: number): Box {
  return {
    x: target.x - room,
    y: target.y - room,
    width: target.width + 2 * room,
    height: target.height + 2 * room,
  };
}

/**
 * Where the card goes beside the lit part of the screen: under it, or over it where only that
 * side has the room, and where neither has, on the side with more. It stays inside `within` in
 * any case. Without a target it is in the middle.
 */
export function placeCard(
  card: { width: number; height: number },
  within: Box,
  lit: Box | undefined,
  gap: number,
): CardPlace {
  const right = within.x + within.width - card.width;
  const lowest = within.y + within.height - card.height;
  if (!lit) {
    return {
      x: Math.max(within.x, (within.x + right) / 2),
      y: Math.max(within.y, (within.y + lowest) / 2),
      side: "middle",
    };
  }
  const x = clamp(lit.x + (lit.width - card.width) / 2, within.x, Math.max(within.x, right));
  const under = lit.y + lit.height + gap;
  const over = lit.y - gap - card.height;
  const roomUnder = within.y + within.height - under;
  const roomOver = lit.y - gap - within.y;
  const below = card.height <= roomUnder || (card.height > roomOver && roomUnder >= roomOver);
  return {
    x,
    y: clamp(below ? under : over, within.y, Math.max(within.y, lowest)),
    side: below ? "below" : "above",
  };
}

/**
 * How far to scroll so that a target `size` long, `start` points into a view `room` long, comes
 * into sight: to its middle, which leaves the card a side. Not at all where all of it is in sight.
 */
export function scrollToShow(start: number, size: number, room: number): number {
  if (start >= 0 && start + size <= room) return 0;
  // Of a target longer than the view, its start.
  return size > room ? start : start - (room - size) / 2;
}

/** Whether two boxes are the same to within half a point. */
export function sameBox(a: Box | undefined, b: Box | undefined): boolean {
  if (!a || !b) return a === b;
  const keys = ["x", "y", "width", "height"] as const;
  return keys.every((key) => Math.abs(a[key] - b[key]) <= 0.5);
}

/** The whole screen but for the lit part, as an SVG path filled with the even-odd rule. */
export function scrimPath(
  screen: { width: number; height: number },
  lit: Box | undefined,
  corner: number,
): string {
  const whole = `M0 0H${screen.width}V${screen.height}H0Z`;
  if (!lit) return whole;
  const { x, y, width, height } = lit;
  const r = Math.max(0, Math.min(corner, width / 2, height / 2));
  const arc = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  return (
    `${whole}M${x + r} ${y}h${width - 2 * r}${arc(r, r)}v${height - 2 * r}${arc(-r, r)}` +
    `h${2 * r - width}${arc(-r, -r)}v${2 * r - height}${arc(r, -r)}Z`
  );
}

/**
 * Whether the screen reader's focus goes to the card now: as the tour opens and with each step,
 * once the card is where that step puts it.
 */
export function focusesCard(told: string | undefined, step: string, placed: boolean): boolean {
  return placed && told !== step;
}

/** Names of the parts of the screen a tour points at, each with what the app gave the name to. */
export class TargetNames<Node> {
  readonly #nodes = new Map<string, Node[]>();

  /** Names a part of the screen until the function it returns is called. */
  add(name: string, node: Node): () => void {
    this.#nodes.set(name, [...(this.#nodes.get(name) ?? []), node]);
    return () => {
      const left = (this.#nodes.get(name) ?? []).filter((other) => other !== node);
      if (left.length > 0) this.#nodes.set(name, left);
      else this.#nodes.delete(name);
    };
  }

  /** The part with a name. Of several, the one that came last: a screen over another. */
  find(name: string | undefined): Node | undefined {
    return name === undefined ? undefined : this.#nodes.get(name)?.at(-1);
  }
}
