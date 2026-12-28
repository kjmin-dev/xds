// The windows that cover the screen: a sheet, a dialog, a lightbox, a tour, an app shell's drawer.
//
// iOS presents a window from the screen under it, which presents one at a time: UIKit refuses one
// that comes before the last is gone, and React Native neither tries again nor says so. The dialog
// an app opens from the choice in a sheet would never come up, since the sheet is still on its way
// out. So a window waits here for those that are leaving, and stays drawn until iOS says that it
// is gone. On Android a window opens over whatever is open, and goes with its view.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Platform } from "react-native";

/** The windows on their way out, from when they begin to close until they are gone. */
const leaving = new Set<object>();
/** What waits for the last of them to be gone. */
const waiting = new Set<() => void>();

function gone(window: object) {
  if (!leaving.delete(window) || leaving.size > 0) return;
  // Each takes itself out as it is told.
  for (const turn of waiting) turn();
}

/** Calls `turn` once no window is leaving. Returns what gives up the wait. */
function whenClear(turn: () => void): () => void {
  const told = () => {
    waiting.delete(told);
    turn();
  };
  if (leaving.size === 0) told();
  else waiting.add(told);
  return () => waiting.delete(told);
}

/**
 * How long iOS may take to say that a window is gone. It says so within a few frames. Without an
 * answer the window is taken for gone: every other one would wait for it forever.
 */
const DISMISSAL_LIMIT = 1000;

/** Where a window is on iOS: `leaving` once iOS was asked to take it away. */
type Stage = "away" | "up" | "leaving";

/**
 * A window of React Native's `Modal`, drawn while `drawn` is set, with `modal` spread on it.
 *
 * `wanted` asks for it, and drops it once its own way out, if it has one, has played. `closing`
 * says that this way out has begun, which is when another may be asked for. `onGone` is called
 * once after each closing, when the window is gone, and not when the component is taken away: give
 * it a function that stays the same.
 */
export function useWindow(wanted: boolean, closing = !wanted, onGone?: () => void) {
  const ios = Platform.OS === "ios";
  const [stage, setStage] = useState<Stage>("away");
  const [shown, setShown] = useState(false);
  const [token] = useState(() => ({}));
  const drawn = ios ? stage !== "away" : wanted;
  // The next one waits for a window of its own to be shown.
  if (!drawn && shown) setShown(false);

  // Before the effect below, of this window or of another, asks whether one is leaving: React
  // runs every layout effect of a change before the first of the other effects.
  useLayoutEffect(() => {
    if (!ios || !drawn || !closing) return;
    leaving.add(token);
    return () => gone(token);
  }, [ios, drawn, closing, token]);

  useEffect(() => {
    if (!ios) return;
    if (stage === "leaving") {
      const late = setTimeout(() => setStage("away"), DISMISSAL_LIMIT);
      return () => clearTimeout(late);
    }
    if (wanted) return stage === "away" ? whenClear(() => setStage("up")) : undefined;
    // A window that never came up has nothing to take away, and iOS would not tell of it.
    if (stage === "up") setStage(shown ? "leaving" : "away");
  }, [ios, stage, wanted, shown]);

  const wasDrawn = useRef(false);
  useEffect(() => {
    if (!drawn && wasDrawn.current) onGone?.();
    wasDrawn.current = drawn;
  }, [drawn, onGone]);

  return {
    drawn,
    /** Whether the window is on the screen, so that what is in it can be measured and move. */
    shown: drawn && shown,
    modal: {
      visible: !ios || stage === "up",
      onShow: () => setShown(true),
      onDismiss: () => setStage("away"),
    },
  };
}
