import 'dart:ui' show FontFeature, SemanticsRole;

import 'package:flutter/widgets.dart' as w;

import 'defaults.dart';
import 'text.dart';
import 'theme.dart';

enum MeterTone { auto, accent, success, warning, danger }

MeterTone _resolveMeterTone({
  required double value,
  required double min,
  required double max,
  double? low,
  double? high,
  double? optimum,
  required MeterTone tone,
}) {
  if (tone != MeterTone.auto) return tone;
  if (low == null && high == null) return MeterTone.accent;
  final clamped = value.isFinite ? value.clamp(min, max) : min;
  final lo = low ?? min;
  final hi = high ?? max;
  final opt = optimum ?? (min + max) / 2;
  int region(double n) => n < lo ? 0 : (n > hi ? 2 : 1);
  final distance = (region(clamped) - region(opt)).abs();
  if (distance == 0) return MeterTone.success;
  if (distance == 1) return MeterTone.warning;
  return MeterTone.danger;
}

/// Displays a scalar measurement within a known range with optional threshold coloring.
class Meter extends w.StatelessWidget {
  const Meter({
    super.key,
    required this.value,
    required this.label,
    this.min = 0,
    this.max = 100,
    this.low,
    this.high,
    this.optimum,
    this.valueLabel,
    this.tone,
  });

  final double value;
  final String label;
  final double min;
  final double max;
  final double? low;
  final double? high;
  final double? optimum;
  final String? valueLabel;

  /// Without one, it is the closest [Defaults]' or `auto`.
  final MeterTone? tone;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final resolvedInputTone =
        tone ?? Defaults.of(context).meter.tone ?? MeterTone.auto;
    final span = max - min;
    final clamped = value.isFinite && span > 0 ? value.clamp(min, max) : min;
    final fraction = span > 0 ? ((clamped - min) / span).clamp(0.0, 1.0) : 0.0;
    final resolvedTone = _resolveMeterTone(
      value: value,
      min: min,
      max: max,
      low: low,
      high: high,
      optimum: optimum,
      tone: resolvedInputTone,
    );
    final fillColor = switch (resolvedTone) {
      MeterTone.success => c.statusSuccess,
      MeterTone.warning => c.statusWarning,
      MeterTone.danger => c.statusDanger,
      MeterTone.auto || MeterTone.accent => c.progressFill,
    };

    return w.Semantics(
      role: SemanticsRole.progressBar,
      label: label,
      minValue: '$min',
      maxValue: '$max',
      value: '$clamped',
      hint: valueLabel,
      excludeSemantics: true,
      child: w.Column(
        crossAxisAlignment: w.CrossAxisAlignment.stretch,
        mainAxisSize: w.MainAxisSize.min,
        spacing: theme.space.s2,
        children: [
          w.Row(
            crossAxisAlignment: w.CrossAxisAlignment.baseline,
            textBaseline: w.TextBaseline.alphabetic,
            mainAxisAlignment: w.MainAxisAlignment.spaceBetween,
            spacing: theme.space.s2,
            children: [
              w.Flexible(
                child: Text(
                  label,
                  variant: TextVariant.label,
                  tone: TextTone.primary,
                ),
              ),
              if (valueLabel case final shown?)
                w.Text(
                  shown,
                  style: theme
                      .text(theme.typography.detail, c.textSecondary)
                      .copyWith(
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                ),
            ],
          ),
          w.ClipRRect(
            borderRadius: w.BorderRadius.circular(theme.radius.full),
            child: w.Container(
              height: theme.space.s2,
              color: c.progressTrack,
              alignment: w.AlignmentDirectional.centerStart,
              child: w.FractionallySizedBox(
                widthFactor: fraction,
                heightFactor: 1,
                child: w.DecoratedBox(
                  decoration: w.BoxDecoration(
                    color: fillColor,
                    borderRadius: w.BorderRadius.circular(theme.radius.full),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
