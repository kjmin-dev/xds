import 'dart:math' as math;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/semantics.dart' show SemanticsProperties;
import 'package:flutter/widgets.dart';

import 'chart_layout.dart';
import 'defaults.dart';
import 'theme.dart';

enum ChartVariant { line, area, bar, pie, donut }

/// One data series plotted by [Chart].
@immutable
class ChartSeries {
  const ChartSeries({
    required this.id,
    required this.label,
    required this.data,
    this.colorIndex,
  });

  final String id;
  final String label;
  final List<double> data;

  /// Which of the six chart colors it has, from 1; that of its place among the series unless set.
  /// The slices of a pie or a donut start from it.
  final int? colorIndex;

  @override
  bool operator ==(Object other) =>
      other is ChartSeries &&
      other.id == id &&
      other.label == label &&
      other.colorIndex == colorIndex &&
      listEquals(other.data, data);

  @override
  int get hashCode => Object.hash(id, label, colorIndex, Object.hashAll(data));
}

/// Values as lines, areas, bars, or the slices of a pie or a donut. Bars and areas start at zero,
/// and a negative value goes down from it. Assistive technology reads the values by category.
class Chart extends StatelessWidget {
  const Chart({
    super.key,
    required this.label,
    required this.series,
    this.variant,
    this.categories,
    this.height = 220,
    this.showGrid = true,
    this.showLegend = true,
    this.showAxis = true,
  });

  final String label;

  /// Without one, it is the closest [Defaults]' or `line`.
  final ChartVariant? variant;

  /// A pie and a donut are of the first one alone.
  final List<ChartSeries> series;

  /// What the places along the axis, or the slices, are called: by their number unless set.
  final List<String>? categories;
  final double height;
  final bool showGrid;
  final bool showLegend;
  final bool showAxis;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final resolvedVariant =
        variant ?? Defaults.of(context).chart.variant ?? ChartVariant.line;
    final palette = [
      c.chart1,
      c.chart2,
      c.chart3,
      c.chart4,
      c.chart5,
      c.chart6,
    ];
    Color color(int wanted) => palette[(wanted - 1) % palette.length];

    final isRound =
        resolvedVariant == ChartVariant.pie ||
        resolvedVariant == ChartVariant.donut;
    final drawn = isRound ? series.take(1).toList() : series;
    final named = categories ?? const <String>[];
    final count = drawn.fold(
      named.length,
      (most, one) => math.max(most, one.data.length),
    );
    final places = [
      for (var i = 0; i < count; i++) i < named.length ? named[i] : '${i + 1}',
    ];
    final colors = isRound
        ? [
            for (var i = 0; i < count; i++)
              color((drawn.firstOrNull?.colorIndex ?? 1) + i),
          ]
        : [
            for (final (at, one) in drawn.indexed)
              color(one.colorIndex ?? at + 1),
          ];
    final names = isRound ? places : [for (final one in drawn) one.label];
    final format = numberFormatOf(context);

    return Semantics(
      label: label,
      container: true,
      explicitChildNodes: true,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: theme.space.s2,
        children: [
          SizedBox(
            height: height,
            width: double.infinity,
            child: CustomPaint(
              painter: _ChartPainter(
                variant: resolvedVariant,
                series: drawn,
                categories: named,
                colors: colors,
                values: [
                  for (final (index, place) in places.indexed)
                    [
                      place,
                      for (final one in drawn)
                        if (index < one.data.length && one.data[index].isFinite)
                          '${one.label} ${format.format(one.data[index])}',
                    ].join(', '),
                ],
                tickName: format.format,
                locale: format.locale,
                theme: theme,
                labelStyle: theme
                    .text(theme.typography.footnote, c.chartAxis)
                    .copyWith(
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                scaler: MediaQuery.textScalerOf(context),
                showGrid: showGrid,
                showAxis: showAxis,
                direction: Directionality.of(context),
              ),
            ),
          ),
          if (showLegend && names.isNotEmpty)
            // The values name the series too.
            ExcludeSemantics(
              child: Wrap(
                spacing: theme.space.s3,
                runSpacing: theme.space.s1,
                children: [
                  for (final (index, name) in names.indexed)
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      spacing: theme.space.s1,
                      children: [
                        DecoratedBox(
                          decoration: BoxDecoration(
                            color: colors[index],
                            borderRadius: BorderRadius.circular(
                              theme.radius.sm,
                            ),
                          ),
                          child: SizedBox.square(dimension: theme.space.s2),
                        ),
                        Flexible(
                          child: Text(
                            name,
                            style: theme.text(
                              theme.typography.footnote,
                              c.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _ChartPainter extends CustomPainter {
  _ChartPainter({
    required this.variant,
    required this.series,
    required this.categories,
    required this.colors,
    required this.values,
    required this.tickName,
    required this.locale,
    required this.theme,
    required this.labelStyle,
    required this.scaler,
    required this.showGrid,
    required this.showAxis,
    required this.direction,
  });

  final ChartVariant variant;
  final List<ChartSeries> series;
  final List<String> categories;

  /// Those of the series, or of the slices.
  final List<Color> colors;

  /// What is read of each place: its category, and every series with its value.
  final List<String> values;
  final String Function(double) tickName;
  final String locale;
  final AcmeThemeData theme;
  final TextStyle labelStyle;
  final TextScaler scaler;
  final bool showGrid;
  final bool showAxis;
  final TextDirection direction;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.width <= 0 || size.height <= 0) return;
    if (variant == ChartVariant.pie || variant == ChartVariant.donut) {
      _paintRound(canvas, size);
    } else {
      _paintAxes(canvas, size);
    }
  }

  void _paintRound(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final thick = theme.border.widthThick;
    final outer = math.max(1.0, size.shortestSide / 2 - thick);
    final inner = variant == ChartVariant.donut ? outer * 0.55 : 0.0;
    final slices = chartSlices(series.firstOrNull?.data ?? const []);
    final edge = Paint()
      ..color = theme.colors.backgroundSurface
      ..style = PaintingStyle.stroke
      ..strokeWidth = thick;
    for (final (index, start, sweep) in slices) {
      final whole = slices.length == 1;
      final outside = Rect.fromCircle(center: center, radius: outer);
      final inside = Rect.fromCircle(center: center, radius: inner);
      final path = Path()..fillType = PathFillType.evenOdd;
      if (whole) {
        // An arc that ends where it starts is not drawn.
        path.addOval(outside);
        if (inner > 0) path.addOval(inside);
      } else {
        path
          ..arcTo(outside, start, sweep, true)
          ..arcTo(inside, start + sweep, -sweep, false)
          ..close();
      }
      canvas.drawPath(path, Paint()..color = colors[index]);
      if (!whole) canvas.drawPath(path, edge);
    }
  }

  TextPainter _label(String text) => TextPainter(
    text: TextSpan(text: text, style: labelStyle),
    textDirection: direction,
    textScaler: scaler,
    maxLines: 1,
  )..layout();

  void _paintAxes(Canvas canvas, Size size) {
    final space = theme.space, border = theme.border;
    final ltr = direction == TextDirection.ltr;
    final scale = ChartScale.of(series, line: variant == ChartVariant.line);
    final ticks = [for (final tick in scale.ticks) _label(tickName(tick))];
    final names = [for (final name in categories) _label(name)];
    double widest(List<TextPainter> of) =>
        of.fold(0, (most, label) => math.max(most, label.width));

    final line = ticks.first.height;
    final gutter = showAxis ? widest(ticks) + space.s2 : 0.0;
    // Half a line above the highest value, whose label is centered on it.
    final top = line / 2 + border.widthThick;
    final bottom = showAxis ? line + space.s1 : border.widthThick;
    final at = ChartPlot(
      plot: Rect.fromLTWH(
        ltr ? gutter : 0,
        top,
        math.max(1, size.width - gutter),
        math.max(1, size.height - top - bottom),
      ),
      scale: scale,
      count: values.length,
      direction: direction,
    );

    void across(double y, Color color) => canvas.drawLine(
      Offset(at.plot.left, y),
      Offset(at.plot.right, y),
      Paint()
        ..color = color
        ..strokeWidth = border.widthThin,
    );

    if (showGrid) {
      for (final tick in scale.ticks) {
        if (tick != 0) across(at.y(tick), theme.colors.chartGrid);
      }
    }
    if (showAxis) {
      for (final (index, label) in ticks.indexed) {
        label.paint(
          canvas,
          Offset(
            ltr
                ? gutter - space.s2 - label.width
                : size.width - gutter + space.s2,
            at.y(scale.ticks[index]) - label.height / 2,
          ),
        );
      }
      final every = at.labelEvery(widest(names) + space.s1);
      for (final (index, label) in names.indexed) {
        if (index % every != 0) continue;
        label.paint(
          canvas,
          Offset(at.x(index) - label.width / 2, size.height - label.height),
        );
      }
    }

    if (variant == ChartVariant.bar) {
      for (final (one, bar) in at.bars(series)) {
        canvas.drawRRect(
          RRect.fromRectAndRadius(bar, Radius.circular(border.widthThick)),
          Paint()..color = colors[one],
        );
      }
    }
    final lines = variant == ChartVariant.bar
        ? const <(int, List<Offset>)>[]
        : [
            for (final (one, series) in series.indexed)
              for (final run in at.runs(series.data)) (one, run),
          ];
    if (variant == ChartVariant.area) {
      for (final (one, run) in lines) {
        canvas.drawPath(
          Path()..addPolygon([
            Offset(run.first.dx, at.zero),
            ...run,
            Offset(run.last.dx, at.zero),
          ], true),
          Paint()..color = colors[one].withValues(alpha: 0.18),
        );
      }
    }
    // Over the bars and the areas, which start at it.
    if (scale.holdsZero) across(at.zero, theme.colors.chartAxis);
    for (final (one, run) in lines) {
      if (run.length == 1) {
        // A value alone has no line to be on.
        canvas.drawCircle(
          run.single,
          border.widthThick,
          Paint()..color = colors[one],
        );
        continue;
      }
      canvas.drawPath(
        Path()..addPolygon(run, false),
        Paint()
          ..color = colors[one]
          ..style = PaintingStyle.stroke
          ..strokeWidth = border.widthThick
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );
    }
  }

  /// A part of the chart for each category, from the side reading starts, to be found by touch and
  /// read in order.
  @override
  SemanticsBuilderCallback get semanticsBuilder => (size) {
    final width = size.width / math.max(1, values.length);
    return [
      for (final (index, value) in values.indexed)
        CustomPainterSemantics(
          key: ValueKey(index),
          rect: Rect.fromLTWH(
            direction == TextDirection.ltr
                ? index * width
                : size.width - (index + 1) * width,
            0,
            width,
            size.height,
          ),
          properties: SemanticsProperties(
            label: value,
            textDirection: direction,
          ),
        ),
    ];
  };

  @override
  bool shouldRebuildSemantics(_ChartPainter oldDelegate) =>
      direction != oldDelegate.direction ||
      !listEquals(values, oldDelegate.values);

  @override
  bool shouldRepaint(_ChartPainter oldDelegate) =>
      variant != oldDelegate.variant ||
      theme != oldDelegate.theme ||
      labelStyle != oldDelegate.labelStyle ||
      scaler != oldDelegate.scaler ||
      locale != oldDelegate.locale ||
      showGrid != oldDelegate.showGrid ||
      showAxis != oldDelegate.showAxis ||
      direction != oldDelegate.direction ||
      !listEquals(series, oldDelegate.series) ||
      !listEquals(categories, oldDelegate.categories) ||
      !listEquals(colors, oldDelegate.colors);
}
