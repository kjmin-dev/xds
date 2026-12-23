import 'dart:ui' show FontFeature;

import 'package:flutter/widgets.dart' as w;

import 'labels.dart';
import 'sparkline.dart';
import 'text.dart';
import 'theme.dart';

enum StatDeltaTone { neutral, success, danger }

/// Displays a KPI metric with a label, tabular-numeral value, optional delta, description,
/// and sparkline.
class StatCard extends w.StatelessWidget {
  const StatCard({
    super.key,
    required this.label,
    required this.value,
    this.delta,
    this.deltaTone = StatDeltaTone.neutral,
    this.description,
    this.sparkline,
  });

  final String label;
  final String value;
  final String? delta;
  final StatDeltaTone deltaTone;
  final String? description;
  final List<double>? sparkline;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final deltaColor = switch (deltaTone) {
      StatDeltaTone.success => c.statusSuccess,
      StatDeltaTone.danger => c.statusDanger,
      StatDeltaTone.neutral => c.textSecondary,
    };
    final sparkTone = switch (deltaTone) {
      StatDeltaTone.success => SparklineTone.success,
      StatDeltaTone.danger => SparklineTone.danger,
      StatDeltaTone.neutral => SparklineTone.accent,
    };

    return w.Container(
      padding: w.EdgeInsets.all(theme.space.s4),
      decoration: w.BoxDecoration(
        color: c.backgroundSurface,
        borderRadius: w.BorderRadius.circular(theme.radius.lg),
        border: w.Border.all(
          color: c.borderDefault,
          width: theme.border.widthThin,
        ),
      ),
      child: w.Column(
        crossAxisAlignment: w.CrossAxisAlignment.stretch,
        mainAxisSize: w.MainAxisSize.min,
        spacing: theme.space.s2,
        children: [
          Text(label, variant: TextVariant.detail, tone: TextTone.secondary),
          w.Row(
            crossAxisAlignment: w.CrossAxisAlignment.end,
            mainAxisAlignment: w.MainAxisAlignment.spaceBetween,
            spacing: theme.space.s3,
            children: [
              w.Flexible(
                child: w.Wrap(
                  crossAxisAlignment: w.WrapCrossAlignment.center,
                  spacing: theme.space.s2,
                  runSpacing: theme.space.s1,
                  children: [
                    w.Text(
                      value,
                      style: theme
                          .text(theme.typography.title, c.textPrimary)
                          .copyWith(
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                    ),
                    if (delta case final shown?)
                      w.Text(
                        shown,
                        style: theme
                            .text(theme.typography.detail, deltaColor)
                            .copyWith(
                              fontFeatures: const [
                                FontFeature.tabularFigures(),
                              ],
                            ),
                      ),
                  ],
                ),
              ),
              if (sparkline case final points? when points.isNotEmpty)
                Sparkline(
                  data: points,
                  label: Labels.of(context).trend.replaceAll('{name}', label),
                  variant: SparklineVariant.line,
                  tone: sparkTone,
                ),
            ],
          ),
          if (description case final text?)
            Text(text, variant: TextVariant.detail, tone: TextTone.secondary),
        ],
      ),
    );
  }
}
