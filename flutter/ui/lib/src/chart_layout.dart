import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:intl/intl.dart' show Intl, NumberFormat;

import 'chart.dart';

/// Numbers in the app's language, or English where it is not one `intl` knows.
NumberFormat numberFormatOf(BuildContext context) {
  final locale = Localizations.maybeLocaleOf(context);
  final name = [
    if (locale != null) ...[
      Intl.canonicalizedLocale(locale.toString()),
      Intl.canonicalizedLocale(locale.languageCode),
    ],
    if (Intl.defaultLocale case final fallback?)
      Intl.canonicalizedLocale(fallback),
  ].firstWhere(NumberFormat.localeExists, orElse: () => 'en_US');
  return NumberFormat.decimalPattern(name)..maximumFractionDigits = 2;
}

/// The values a chart spans, and those its lines and labels are at.
@immutable
class ChartScale {
  const ChartScale(this.min, this.max, this.ticks);

  /// Holds every value and zero, from which bars and areas start; a [line] that would look flat
  /// from zero is without it. Its ends and its ticks are whole steps from zero.
  factory ChartScale.of(List<ChartSeries> series, {bool line = false}) {
    var low = double.infinity, high = double.negativeInfinity;
    for (final value in series.expand((one) => one.data)) {
      if (!value.isFinite) continue;
      low = math.min(low, value);
      high = math.max(high, value);
    }
    if (!line || !_looksFlatFromZero(low, high)) {
      low = math.min(low, 0);
      high = math.max(high, 0);
    }
    if (low == high) return const ChartScale(0, 1, [0, 1]);
    final step = _roundStep((high - low) / 3);
    final first = (low / step + 1e-9).floor();
    final last = (high / step - 1e-9).ceil();
    // Each from its own multiple: added up, tenths would drift.
    double at(int n) => double.parse((n * step).toStringAsPrecision(12));
    return ChartScale(at(first), at(last), [
      for (var n = first; n <= last; n++) at(n),
    ]);
  }

  final double min, max;
  final List<double> ticks;

  /// Whether zero is on it, and so the line the shapes stand on.
  bool get holdsZero => min <= 0 && max >= 0;

  /// Whether a line over these values would look flat on a scale from zero: they are all on one
  /// side of it, and less than a sixth of the way to the furthest apart, as spreadsheets have it.
  static bool _looksFlatFromZero(double low, double high) =>
      low * high > 0 &&
      high > low &&
      high - low < math.max(low.abs(), high.abs()) / 6;

  /// The round number at or above [rough]: 1, 2, 2.5 or 5 times a power of ten. The labels have
  /// two decimals, so it has no more: labels of finer steps would be wrong, or the same.
  static double _roundStep(double rough) {
    final power = math
        .pow(10, math.max(-2, (math.log(rough) / math.ln10).floor()))
        .toDouble();
    final steps = power < 0.1 ? const [1, 2, 5, 10] : const [1, 2, 2.5, 5, 10];
    return power *
        steps.firstWhere(
          (times) => times * power >= rough * 0.999,
          orElse: () => 10,
        );
  }
}

/// Where the values of a chart with axes are: inside [plot], for [count] categories, from the side
/// reading starts.
@immutable
class ChartPlot {
  const ChartPlot({
    required this.plot,
    required this.scale,
    required this.count,
    required this.direction,
  });

  final Rect plot;
  final ChartScale scale;
  final int count;
  final TextDirection direction;

  double get zero => y(0);

  double y(double value) =>
      plot.top +
      (1 - (value - scale.min) / (scale.max - scale.min)) * plot.height;

  /// The middle of a place along the axis, where its category's label, a line's point and the
  /// middle of its bars are.
  double x(int index) => _fromStart((index + 0.5) / count * plot.width);

  double _fromStart(double way) =>
      direction == TextDirection.ltr ? plot.left + way : plot.right - way;

  /// The points of a line, in runs: a value that is no number leaves a gap in it.
  List<List<Offset>> runs(List<double> data) {
    final runs = <List<Offset>>[];
    var open = false;
    for (final (index, value) in data.indexed) {
      if (value.isFinite) {
        if (!open) runs.add([]);
        runs.last.add(Offset(x(index), y(value)));
      }
      open = value.isFinite;
    }
    return runs;
  }

  /// The bars, by the place of their series: a group for each category with its middle where the
  /// category's is. A bar goes from zero to its value, up or down. A zero has none, nor has a value
  /// that is no number.
  List<(int, Rect)> bars(List<ChartSeries> series) {
    if (count == 0 || series.isEmpty) return const [];
    final place = plot.width / count;
    final gap = series.length > 1 ? math.min(2.0, place * 0.05) : 0.0;
    final width = (place * 0.75 - gap * (series.length - 1)) / series.length;
    final group = width * series.length + gap * (series.length - 1);
    return [
      for (final (at, one) in series.indexed)
        for (final (index, value) in one.data.indexed)
          if (value.isFinite && value != 0)
            (
              at,
              Rect.fromPoints(
                Offset(
                  _fromStart(
                    (index + 0.5) * place - group / 2 + at * (width + gap),
                  ),
                  zero,
                ),
                Offset(
                  _fromStart(
                    (index + 0.5) * place -
                        group / 2 +
                        at * (width + gap) +
                        width,
                  ),
                  y(value),
                ),
              ),
            ),
    ];
  }

  /// Of how many categories one is labelled, so that labels this wide do not run together.
  int labelEvery(double labelWidth) =>
      count == 0 ? 1 : math.max(1, (labelWidth / (plot.width / count)).ceil());
}

/// The slices of a pie of [data] by their place in it, each with where it starts and how far it
/// goes, clockwise from the top. A slice has a size, so zero, a negative value and one that is no
/// number have none.
List<(int, double, double)> chartSlices(List<double> data) {
  final sized = [
    for (final (index, value) in data.indexed)
      if (value.isFinite && value > 0) (index, value),
  ];
  final total = sized.fold(0.0, (sum, slice) => sum + slice.$2);
  var start = -math.pi / 2;
  return [
    for (final (index, value) in sized)
      (index, start, start += value / total * math.pi * 2),
  ].map((slice) => (slice.$1, slice.$2, slice.$3 - slice.$2)).toList();
}
