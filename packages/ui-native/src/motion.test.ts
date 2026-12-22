import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultTheme } from "@acme/tokens";
import { pulseSteps, settledSpring } from "./motion-core.ts";

function simulateCriticallyDamped(durationMs: number) {
  const config = settledSpring(durationMs);
  const omega = Math.sqrt(config.stiffness);
  let previous = 0;
  let settledAtMs: number | undefined;
  // Step at 120Hz (8.333ms) and check monotonic approach and settling time.
  for (let ms = 1; ms <= durationMs * 3; ms += 1) {
    const t = ms / 1000;
    const envelope = Math.exp(-omega * t);
    const remaining = (1 + omega * t) * envelope;
    const position = 1 - remaining;
    const speed = omega * omega * t * envelope;
    assert.ok(position >= previous, `expected monotonic progress at ${ms}ms`);
    assert.ok(position <= 1, `expected no overshoot at ${ms}ms`);
    previous = position;
    if (
      settledAtMs === undefined &&
      remaining <= config.restDisplacementThreshold &&
      speed <= config.restSpeedThreshold
    ) {
      settledAtMs = ms;
    }
  }
  return { config, settledAtMs };
}

test("settledSpring produces a critically damped native spring", () => {
  const config = settledSpring(320);
  assert.equal(config.mass, 1);
  assert.equal(config.damping, 2 * Math.sqrt(config.stiffness));
  assert.equal(config.overshootClamping, true);
  assert.equal(config.useNativeDriver, true);
  assert.equal(config.velocity, 0);
});

test("settledSpring settles monotonically near each duration token without a long tail", () => {
  for (const durationMs of [120, 200, 320]) {
    const { settledAtMs } = simulateCriticallyDamped(durationMs);
    assert.ok(settledAtMs !== undefined, `expected ${durationMs}ms spring to reach rest`);
    assert.ok(
      settledAtMs >= durationMs && settledAtMs <= durationMs * 1.25,
      `expected ${durationMs}ms spring to settle within [${durationMs}, ${durationMs * 1.25}]ms, got ${settledAtMs}ms`,
    );
  }
});

test("settledSpring forwards velocity and guards non-positive durations", () => {
  const withVelocity = settledSpring(320, 2.5);
  assert.equal(withVelocity.velocity, 2.5);

  const guarded = settledSpring(0);
  assert.ok(Number.isFinite(guarded.stiffness) && guarded.stiffness > 0);
  assert.ok(Number.isFinite(guarded.damping) && guarded.damping > 0);
  assert.ok(Number.isFinite(guarded.restSpeedThreshold) && guarded.restSpeedThreshold > 0);
});

test("defaultTheme provides compact sizes and reduced motion tokens", () => {
  assert.equal(defaultTheme.size.pointer.controlMd, 36);
  assert.equal(defaultTheme.size.compact.pointer.controlMd, 30);
  assert.equal(defaultTheme.size.touch.controlMd, 48);
  assert.equal(defaultTheme.size.compact.touch.controlMd, 40);
  assert.ok(defaultTheme.size.compact.pointer.controlSm >= defaultTheme.size.pointer.targetMin);

  assert.equal(defaultTheme.motionReduced.duration.fast, 0);
  assert.equal(defaultTheme.motionReduced.duration.normal, 0);
  assert.equal(defaultTheme.motionReduced.duration.slow, 0);
  assert.equal(defaultTheme.motionReduced.duration.pulse, 0);
  assert.equal(defaultTheme.motionReduced.pressScale, 1);
  // Semantic timers stay intact under reduced motion.
  assert.equal(defaultTheme.motionReduced.duration.toast, defaultTheme.motion.duration.toast);
  assert.equal(
    defaultTheme.motionReduced.duration.tooltipDelay,
    defaultTheme.motion.duration.tooltipDelay,
  );
});

// behavior: Message.animatesStreaming
test("a pulse goes there and back in the theme's time, and keeps still under reduced motion", () => {
  const { pulse } = defaultTheme.motion.duration;
  const steps = pulseSteps(true, false, pulse);
  assert.deepEqual(
    steps.map(({ toValue }) => toValue),
    [1, 0],
  );
  assert.equal(
    steps.reduce((total, { duration }) => total + duration, 0),
    pulse,
  );
  assert.deepEqual(pulseSteps(true, true, pulse), []);
  assert.deepEqual(pulseSteps(false, false, pulse), []);
});
