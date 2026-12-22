import 'dart:ui' show SemanticsRole;

import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'haptics.dart';
import 'labels.dart';
import 'steps.dart';
import 'text.dart';
import 'theme.dart';

/// One step in a [FormWizard].
@w.immutable
final class FormWizardStep {
  const FormWizardStep({
    required this.id,
    required this.title,
    this.description,
    this.optional = false,
  });

  final String id;
  final String title;
  final String? description;

  /// Whether the step can be left empty, which the wizard says beside it.
  final bool optional;
}

/// Multi-step form container pairing step indicators with validation gating,
/// previous/next/complete actions, and optional summary state.
class FormWizard extends w.StatelessWidget {
  const FormWizard({
    super.key,
    required this.label,
    required this.steps,
    required this.currentStep,
    this.canAdvance = true,
    this.previousLabel,
    this.nextLabel,
    this.completeLabel,
    this.summary,
    this.onStepChanged,
    this.onComplete,
    this.child,
  });

  final String label;
  final List<FormWizardStep> steps;
  final int currentStep;
  final bool canAdvance;
  final String? previousLabel;
  final String? nextLabel;
  final String? completeLabel;
  final String? summary;
  final w.ValueChanged<int>? onStepChanged;
  final w.VoidCallback? onComplete;
  final w.Widget? child;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final labels = Labels.of(context);
    final colors = theme.colors;
    final safeStep = steps.isEmpty ? 0 : currentStep.clamp(0, steps.length - 1);
    final isFirst = safeStep <= 0;
    final isLast = steps.isEmpty || safeStep >= steps.length - 1;
    final progress = labels.formatStepProgress(safeStep + 1, steps.length);

    return w.Semantics(
      container: true,
      explicitChildNodes: true,
      role: SemanticsRole.region,
      label: label,
      child: w.Container(
        padding: w.EdgeInsets.all(theme.space.s4),
        decoration: w.BoxDecoration(
          color: colors.backgroundSurface,
          borderRadius: w.BorderRadius.circular(theme.radius.lg),
          border: w.Border.all(
            color: colors.borderDefault,
            width: theme.border.widthThin,
          ),
        ),
        child: w.Column(
          mainAxisSize: w.MainAxisSize.min,
          crossAxisAlignment: w.CrossAxisAlignment.stretch,
          spacing: theme.space.s4,
          children: [
            if (steps.isNotEmpty) ...[
              w.Semantics(
                container: true,
                liveRegion: true,
                child: Text(
                  progress,
                  variant: TextVariant.footnote,
                  tone: TextTone.secondary,
                ),
              ),
              Steps(
                label: progress,
                steps: [
                  for (var i = 0; i < steps.length; i++)
                    StepItem(
                      value: steps[i].id,
                      label: steps[i].title,
                      description: switch ((
                        steps[i].description,
                        steps[i].optional,
                      )) {
                        (final text?, true) => '$text · ${labels.optional}',
                        (null, true) => labels.optional,
                        (final text, false) => text,
                      },
                      completed: i < safeStep,
                    ),
                ],
                value: steps[safeStep].id,
                layout: StepsLayout.horizontal,
              ),
            ],
            if (summary != null)
              Text(
                summary!,
                variant: TextVariant.body,
                tone: TextTone.secondary,
              ),
            ?child,
            w.Row(
              spacing: theme.space.s2,
              children: [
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
                    size: ControlSize.md,
                  ),
                const w.Spacer(),
                if (isLast)
                  Button(
                    label: completeLabel ?? labels.complete,
                    onPressed: canAdvance
                        ? () {
                            triggerAcmeHaptic(AcmeHaptic.notificationSuccess);
                            onComplete?.call();
                          }
                        : null,
                    disabled: !canAdvance,
                    variant: ButtonVariant.primary,
                    size: ControlSize.md,
                  )
                else
                  Button(
                    label: nextLabel ?? labels.next,
                    onPressed: canAdvance
                        ? () {
                            triggerAcmeHaptic(AcmeHaptic.selection);
                            onStepChanged?.call(
                              (safeStep + 1).clamp(0, steps.length - 1),
                            );
                          }
                        : null,
                    disabled: !canAdvance,
                    variant: ButtonVariant.primary,
                    size: ControlSize.md,
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
