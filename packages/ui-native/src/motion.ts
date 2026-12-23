import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type GestureResponderHandlers,
  type HostInstance,
  Keyboard,
  PanResponder,
  type PanResponderCallbacks,
  Platform,
} from "react-native";
import { type HapticKind, triggerHaptic } from "./haptics.ts";
import { pulseSteps, type SettledSpringConfig, settledSpring } from "./motion-core.ts";
import { MotionContext, type MotionPreference, useTheme } from "./theme.ts";

export { type HapticKind, type SettledSpringConfig, settledSpring, triggerHaptic };

// One answer for the whole app, and one listener: a screen may hold dozens of buttons and
// switches, and each asking the system for itself would cost a native call and a subscription
// apiece, and draw every one of them again when the answer arrived.
let reducedMotion = false;
// Counts the answers asked for and the changes heard, so that an answer that arrives after a
// later one is not taken for the latest.
let latestAnswer = 0;
let systemSubscription: { remove: () => void } | undefined;
const motionListeners = new Set<() => void>();

function setReducedMotion(reduced: boolean) {
  latestAnswer += 1;
  if (reduced === reducedMotion) return;
  reducedMotion = reduced;
  for (const listener of motionListeners) listener();
}

function subscribeToMotion(listener: () => void) {
  motionListeners.add(listener);
  if (motionListeners.size === 1) {
    systemSubscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReducedMotion,
    );
    // Asked again whenever the first component starts to listen: the setting may have changed
    // while none did.
    latestAnswer += 1;
    const asked = latestAnswer;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (asked === latestAnswer) setReducedMotion(reduced);
      })
      // Without an answer motion stays as it was, until the listener reports a change.
      .catch(() => {});
  }
  return () => {
    motionListeners.delete(listener);
    if (motionListeners.size === 0) {
      systemSubscription?.remove();
      systemSubscription = undefined;
    }
  };
}

const getReducedMotion = () => reducedMotion;
const getServerReducedMotion = () => false;

/** Whether the person asked for less motion, honoring `<AcmeTheme motion="...">` over the system setting. */
export function useReducedMotion(): boolean {
  const forced = useContext(MotionContext);
  const system = useSyncExternalStore(subscribeToMotion, getReducedMotion, getServerReducedMotion);
  return forced !== undefined ? forced === "reduced" : system;
}

/** The motion preference in effect: `"reduced"` or `"standard"`. */
export function useMotion(): MotionPreference {
  return useReducedMotion() ? "reduced" : "standard";
}

/** An animated value that lives as long as the component, starting at `initial`. */
export function useAnimated(initial: number): Animated.Value {
  const [value] = useState(() => new Animated.Value(initial));
  return value;
}

/**
 * A ref to what the latest committed render was given, for a handler that is made once and
 * called long after, such as a gesture's. Give it a name that ends in `Ref`: that is how React
 * Compiler knows a ref that one of our own hooks returns, and leaves reading it out of what a
 * handler depends on.
 */
export function useLatest<T>(value: T): { current: T } {
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });
  return latest;
}

/**
 * The handlers of a pan responder made once, when the component is first drawn. What they need
 * from a later render they read through a ref (`useLatest`).
 */
export function usePanHandlers(callbacks: () => PanResponderCallbacks): GestureResponderHandlers {
  const [responder] = useState(() => PanResponder.create(callbacks()));
  return responder.panHandlers;
}

type Spring = { stiffness: number; damping: number };

/**
 * A spring token as React Native takes it. The token's damping is a ratio, where 1 does not
 * overshoot; React Native wants the coefficient, which for a mass of 1 is `2 × ratio × √stiffness`.
 */
export function spring({ stiffness, damping }: Spring) {
  return { stiffness, damping: 2 * damping * Math.sqrt(stiffness), mass: 1, useNativeDriver: true };
}

/** Height of the on-screen keyboard in points while `active` is true, or 0 otherwise. */
export function useKeyboardHeight(active: boolean): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!active) return;
    // iOS reports the upcoming frame before the keyboard animates in; Android reports once shown.
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const onShow = Keyboard.addListener(showEvent, (event) => {
      setHeight(event.endCoordinates.height);
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      setHeight(0);
    });
    return () => {
      onShow.remove();
      onHide.remove();
      setHeight(0);
    };
  }, [active]);
  return active ? height : 0;
}

/**
 * A value that goes from 0 to 1 and back, over and over, at the pace of the theme's pulse. It
 * stays at 0 while it is not `active`, and when the person asked for less motion.
 */
export function usePulse(active = true): Animated.Value {
  const { motion } = useTheme();
  const reduced = useReducedMotion();
  const value = useAnimated(0);
  useEffect(() => {
    const steps = pulseSteps(active, reduced, motion.duration.pulse);
    if (steps.length === 0) {
      value.setValue(0);
      return;
    }
    const [x1, y1, x2, y2] = motion.easing.standard;
    const easing = Easing.bezier(x1, y1, x2, y2);
    const beat = Animated.loop(
      Animated.sequence(
        steps.map((step) => Animated.timing(value, { ...step, easing, useNativeDriver: true })),
      ),
    );
    beat.start();
    return () => beat.stop();
  }, [active, motion, reduced, value]);
  return value;
}

/**
 * Moves a value to `target` on a spring, or at once when the person asked for less motion.
 * Returns the animated value.
 */
export function useSpring(target: number, given?: Spring): Animated.Value {
  const { motion } = useTheme();
  const token = given ?? motion.spring.default;
  const reduced = useReducedMotion();
  const value = useAnimated(target);
  useEffect(() => {
    if (reduced) {
      value.setValue(target);
      return;
    }
    const animation = Animated.spring(value, { toValue: target, ...spring(token) });
    animation.start();
    return () => animation.stop();
  }, [reduced, target, token, value]);
  return value;
}

/** A scroll view around a view: its place on the screen and in its content, and how to scroll it. */
export type Scroller = HostInstance & {
  scrollTo: (to: { x?: number; y?: number; animated?: boolean }) => void;
};

/**
 * The closest scroll view a view is in, if any. React Native has no call that brings a view into
 * sight, but a view knows its parents, and the parent that is a scroll view has its methods.
 */
export function scrollerOf(view: HostInstance | null): Scroller | undefined {
  let parent = view?.parentElement;
  while (parent) {
    if ("scrollTo" in parent && typeof parent.scrollTo === "function") return parent as Scroller;
    parent = parent.parentElement;
  }
  return undefined;
}
