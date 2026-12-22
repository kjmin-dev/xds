import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'haptics.dart';
import 'labels.dart';
import 'text.dart';
import 'theme.dart';

/// One coachmark step in a [Tour].
@w.immutable
final class TourStep {
  const TourStep({
    required this.id,
    required this.title,
    required this.description,
  });

  final String id;
  final String title;
  final String description;
}

/// Step-by-step coachmark walkthrough card guiding users through features with
/// skip, previous, next, and finish controls.
class Tour extends w.StatelessWidget {
  const Tour({
    super.key,
    required this.open,
    required this.steps,
    this.currentStep = 0,
    this.skipLabel,
    this.previousLabel,
    this.nextLabel,
    this.finishLabel,
    this.onStepChanged,
    this.onOpenChanged,
    this.onComplete,
  });

  final bool open;
  final List<TourStep> steps;
  final int currentStep;
  final String? skipLabel;
  final String? previousLabel;
  final String? nextLabel;
  final String? finishLabel;
  final w.ValueChanged<int>? onStepChanged;
  final w.ValueChanged<bool>? onOpenChanged;
  final w.VoidCallback? onComplete;

  @override
  w.Widget build(w.BuildContext context) {
    if (!open || steps.isEmpty) return const w.SizedBox.shrink();
    final theme = AcmeTheme.of(context);
    final labels = Labels.of(context);
    final colors = theme.colors;
    final safeStep = currentStep.clamp(0, steps.length - 1);
    final step = steps[safeStep];
    final isFirst = safeStep == 0;
    final isLast = safeStep == steps.length - 1;

    return w.Semantics(
      container: true,
      label: '${step.title} (${safeStep + 1} / ${steps.length})',
      child: w.Container(
        padding: w.EdgeInsets.all(theme.space.s4),
        decoration: w.BoxDecoration(
          color: colors.tourBackground,
          borderRadius: w.BorderRadius.circular(theme.radius.lg),
          border: w.Border.all(
            color: colors.tourBorder,
            width: theme.border.widthThin,
          ),
          boxShadow: [theme.shadow.raised.toBoxShadow()],
        ),
        child: w.Column(
          mainAxisSize: w.MainAxisSize.min,
          crossAxisAlignment: w.CrossAxisAlignment.stretch,
          spacing: theme.space.s3,
          children: [
            w.Row(
              mainAxisAlignment: w.MainAxisAlignment.spaceBetween,
              children: [
                w.Text(
                  step.title,
                  style: theme.text(theme.typography.title, colors.tourText),
                ),
                Text(
                  '${safeStep + 1} / ${steps.length}',
                  variant: TextVariant.footnote,
                  tone: TextTone.secondary,
                ),
              ],
            ),
            w.Text(
              step.description,
              style: theme.text(theme.typography.body, colors.tourText),
            ),
            w.Row(
              spacing: theme.space.s2,
              children: [
                Button(
                  label: skipLabel ?? labels.skip,
                  onPressed: () => onOpenChanged?.call(false),
                  variant: ButtonVariant.ghost,
                  size: ControlSize.sm,
                ),
                const w.Spacer(),
                if (!isFirst)
                  Button(
                    label: previousLabel ?? labels.back,
                    onPressed: () {
                      triggerAcmeHaptic(AcmeHaptic.selection);
                      onStepChanged?.call(
                        (safeStep - 1).clamp(0, steps.length - 1),
                      );
                    },
                    variant: ButtonVariant.secondary,
                    size: ControlSize.sm,
                  ),
                if (isLast)
                  Button(
                    label: finishLabel ?? labels.finish,
                    onPressed: () {
                      triggerAcmeHaptic(AcmeHaptic.notificationSuccess);
                      onComplete?.call();
                      onOpenChanged?.call(false);
                    },
                    variant: ButtonVariant.primary,
                    size: ControlSize.sm,
                  )
                else
                  Button(
                    label: nextLabel ?? labels.nextPage,
                    onPressed: () {
                      triggerAcmeHaptic(AcmeHaptic.selection);
                      onStepChanged?.call(
                        (safeStep + 1).clamp(0, steps.length - 1),
                      );
                    },
                    variant: ButtonVariant.primary,
                    size: ControlSize.sm,
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
