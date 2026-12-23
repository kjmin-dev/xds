/**
 * How wide the actions on each side of a SwipeableRow are. The row's offset is counted towards
 * the reading direction: positive shows the leading actions, negative the trailing ones.
 */
export type SwipeSides = { leading: number; trailing: number };

/** A release faster than this, in points per second, decides by itself where the row goes. */
const FLICK = 500;

/** Where a drag of `by` from `from` puts the row: never past the actions, nor to a side with none. */
export function swipeOffset(from: number, by: number, { leading, trailing }: SwipeSides): number {
  return Math.min(leading, Math.max(-trailing, from + by));
}

/** Whether the row is past half the width of the actions it shows, so that a release keeps them. */
export function swipeKeeps(offset: number, { leading, trailing }: SwipeSides): boolean {
  return offset > 0 ? offset > leading / 2 : offset < 0 && -offset > trailing / 2;
}

/**
 * Where a row let go at `offset`, moving at `velocity`, comes to rest. A flick opens the side it
 * goes to, and one back from an open side closes that side rather than opening the other.
 */
export function swipeRest(offset: number, velocity: number, sides: SwipeSides): number {
  const { leading, trailing } = sides;
  if (velocity >= FLICK) return offset < 0 ? 0 : leading;
  if (velocity <= -FLICK) return offset > 0 ? 0 : 0 - trailing;
  if (!swipeKeeps(offset, sides)) return 0;
  return offset > 0 ? leading : -trailing;
}

/**
 * What the Pressable of an action takes. It does not go by whether the row is open: the actions
 * are buttons of the row from the start, for a screen reader, which passes no swipe on.
 *
 * VoiceOver presses a view without `onAccessibilityTap` by a touch at its place, and there the
 * closed row lies over the button and takes it. TalkBack presses the view itself.
 */
export function swipeButton(
  { id, label }: { id: string; label: string },
  onAction: (id: string) => void,
) {
  const act = () => onAction(id);
  return {
    accessible: true,
    role: "button",
    "aria-label": label,
    onPress: act,
    onAccessibilityTap: act,
  } as const;
}
