/** Critically damped spring configuration for a normalized `0..1` overlay transition. */
export type SettledSpringConfig = {
  stiffness: number;
  damping: number;
  mass: 1;
  velocity: number;
  overshootClamping: true;
  restDisplacementThreshold: number;
  restSpeedThreshold: number;
  useNativeDriver: true;
};

// Dimensionless natural frequency `omega * T` for a critically damped spring (`zeta = 1`).
// At `t = T`, `(1 + 8) * exp(-8) ≈ 0.003` (99.7% settled), matching the enter curve's pacing
// while reaching sub-pixel rest (`0.001`) at `~1.15 * T`.
const SETTLE_FACTOR = 8;
const REST_DISPLACEMENT = 0.001;

/**
 * Critically damped `Animated.spring` parameters derived from a duration token (in ms) for a
 * normalized `0..1` progress value.
 *
 * React Native Android's Kotlin `FrameBasedAnimationDriver` (used by `Animated.timing` when
 * `cxxNativeAnimatedEnabled` is off) steps through a 60fps pre-baked array with `Math.round` and
 * no interpolation, capping motion to 60fps with cadence judder on 120Hz displays. `SpringAnimation`
 * evaluates the closed-form physics equation on every Choreographer vsync, animating smoothly at
 * 120Hz without needing Reanimated.
 */
export function settledSpring(durationMs: number, velocity = 0): SettledSpringConfig {
  const seconds = Math.max(durationMs, 1) / 1000;
  const omega = SETTLE_FACTOR / seconds;
  return {
    stiffness: omega * omega,
    damping: 2 * omega,
    mass: 1,
    velocity,
    overshootClamping: true,
    restDisplacementThreshold: REST_DISPLACEMENT,
    // At `r = 0.001` (`omega * t ≈ 9.23`), speed is `~0.0009 * omega`. Scaling the speed threshold
    // with `omega` prevents React Native's default `0.001` speed threshold from holding the
    // animation open for an extra ~150ms invisible tail after the view has already settled.
    restSpeedThreshold: 0.002 * omega,
    useNativeDriver: true,
  };
}

/**
 * The steps of a pulse, a length of `duration` in ms there and back. None while it is not
 * `active` or less motion is asked for: what pulses then keeps still.
 */
export function pulseSteps(
  active: boolean,
  reduced: boolean,
  duration: number,
): { toValue: 0 | 1; duration: number }[] {
  if (!active || reduced) return [];
  return [
    { toValue: 1, duration: duration / 2 },
    { toValue: 0, duration: duration / 2 },
  ];
}
