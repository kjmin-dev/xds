/** A point of a color area, from its top left corner. */
export type AreaPoint = { x: number; y: number };

/** A touch on a color area: where the area last followed it, from when it lands until it is over. */
export type AreaTouch = { last: AreaPoint | undefined };

/** Tells the color picker the point a touch chose, and whether the touch ends with it. */
type Report = (x: number, y: number, end: boolean) => void;

/** A touch landed or moved: the color under it is chosen while the touch goes on. */
export function followTouch(touch: AreaTouch, at: AreaPoint, report: Report): void {
  touch.last = { x: at.x, y: at.y };
  report(at.x, at.y, false);
}

/**
 * A touch is over. One that landed chose a color from that moment, so it ends with one choice,
 * whether or not it went on to drag, and a touch the area never took ends with none.
 *
 * A pan that never moved ends as a failed one (on iOS it only starts with a move), and one that
 * the system took away as a canceled one: both end where the area last followed them, and a
 * finished drag where the finger left.
 */
export function endTouch(
  touch: AreaTouch,
  end: AreaPoint & { canceled: boolean },
  report: Report,
): void {
  const last = touch.last;
  touch.last = undefined;
  if (last === undefined) return;
  const at = end.canceled ? last : end;
  report(at.x, at.y, true);
}
