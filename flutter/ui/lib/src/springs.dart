import 'package:flutter/physics.dart';
import 'package:flutter/widgets.dart';

import 'theme.dart';

/// Moves what a finger let go of to [target] with the theme's spring, from where it is and with
/// the finger's [velocity], or at once when less motion was asked for. Not exported.
///
/// [controller] is an unbounded one: a spring goes past its target.
TickerFuture springTo(
  AnimationController controller,
  double target,
  AcmeThemeData theme, {
  double velocity = 0,
}) {
  if (theme.reducedMotion) {
    controller.value = target;
    return TickerFuture.complete();
  }
  return controller.animateWith(
    SpringSimulation(
      SpringDescription.withDampingRatio(
        mass: 1,
        stiffness: theme.motion.springDefaultStiffness.toDouble(),
        ratio: theme.motion.springDefaultDamping.toDouble(),
      ),
      controller.value,
      target,
      velocity,
      snapToEnd: true,
    ),
  );
}
