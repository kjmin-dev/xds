import 'package:flutter/services.dart';

/// Semantic haptic feedback kinds for touch interactions.
enum AcmeHaptic { selection, impactLight, notificationSuccess }

/// Triggers a semantic haptic cue using Flutter's [HapticFeedback].
Future<void> triggerAcmeHaptic(AcmeHaptic kind) => switch (kind) {
  AcmeHaptic.selection => HapticFeedback.selectionClick(),
  AcmeHaptic.impactLight => HapticFeedback.lightImpact(),
  AcmeHaptic.notificationSuccess => HapticFeedback.successNotification(),
};
