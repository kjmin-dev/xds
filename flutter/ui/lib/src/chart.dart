import 'dart:math' as math;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/widgets.dart';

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

  /// Optional 1..6 semantic chart color slot; defaults to `(index % 6) + 1`.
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

/// Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts.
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
  final List<ChartSeries> series;
  final List<String>? categories;
  final double height;
  final bool showGrid;
  final bool showLegend;
  final bool showAxis;

  static Color _colorForSlot(
    List<Color> palette,
    int? colorIndex,
    int fallbackIndex,
  ) {
    final raw = colorIndex ?? (fallbackIndex + 1);
    final idx = ((raw - 1) % palette.length + palette.length) % palette.length;
    return palette[idx];
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final defaults = Defaults.of(context).chart;
    final resolvedVariant = variant ?? defaults.variant ?? ChartVariant.line;
    final palette = [
      c.chart1,
      c.chart2,
      c.chart3,
      c.chart4,
      c.chart5,
      c.chart6,
    ];
    final isCircular =
        resolvedVariant == ChartVariant.pie ||
        resolvedVariant == ChartVariant.donut;
    final axisStyle = theme.text(theme.typography.footnote, c.chartAxis);
    final legendStyle = theme.text(theme.typography.footnote, c.textSecondary);
    final textDirection = Directionality.of(context);

    final legendItems = <(String, Color)>[];
    if (showLegend) {
      if (isCircular && series.length == 1 && series.first.data.length > 1) {
        final values = series.first.data;
        for (var i = 0; i < values.length; i++) {
          final sliceLabel = categories != null && i < categories!.length
              ? categories![i]
              : 'Slice ${i + 1}';
          legendItems.add((sliceLabel, _colorForSlot(palette, null, i)));
        }
      } else {
        for (var i = 0; i < series.length; i++) {
          final s = series[i];
          legendItems.add((s.label, _colorForSlot(palette, s.colorIndex, i)));
        }
      }
    }

    return Semantics(
      label: label,
      container: true,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: theme.space.s2,
        children: [
          SizedBox(
            height: height,
            width: double.infinity,
            child: ExcludeSemantics(
              child: CustomPaint(
                painter: _ChartPainter(
                  variant: resolvedVariant,
                  series: series,
                  categories: categories,
                  palette: palette,
                  gridColor: c.chartGrid,
                  axisStyle: axisStyle,
                  showGrid: showGrid,
                  showAxis: showAxis,
                  textDirection: textDirection,
                ),
              ),
            ),
          ),
          if (showLegend && legendItems.isNotEmpty)
            Wrap(
              spacing: theme.space.s3,
              runSpacing: theme.space.s1,
              children: [
                for (final (itemLabel, itemColor) in legendItems)
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    spacing: theme.space.s1,
                    children: [
                      DecoratedBox(
                        decoration: BoxDecoration(
                          color: itemColor,
                          borderRadius: BorderRadius.circular(theme.radius.sm),
                        ),
                        child: const SizedBox(width: 8, height: 8),
                      ),
                      Text(itemLabel, style: legendStyle),
                    ],
                  ),
              ],
            ),
        ],
      ),
    );
  }
}

class _ChartDomain {
  const _ChartDomain({
    required this.min,
    required this.max,
    required this.ticks,
  });

  final double min;
  final double max;
  final List<double> ticks;
}

_ChartDomain _computeDomain(List<ChartSeries> series) {
  final values = <double>[];
  for (final s in series) {
    for (final v in s.data) {
      if (v.isFinite) values.add(v);
    }
  }
  if (values.isEmpty) {
    return const _ChartDomain(min: 0, max: 100, ticks: [0, 33, 67, 100]);
  }
  var rawMin = 0.0;
  var rawMax = values.first;
  for (final v in values) {
    if (v < rawMin) rawMin = v;
    if (v > rawMax) rawMax = v;
  }
  final maxVal = rawMax == rawMin ? rawMin + 1 : rawMax;
  final step = (maxVal - rawMin) / 3;
  final ticks = [
    for (var i = 0; i < 4; i++) ((rawMin + step * i) * 100).round() / 100,
  ];
  return _ChartDomain(min: rawMin, max: maxVal, ticks: ticks);
}

String _formatTick(double value) =>
    value == value.roundToDouble() ? value.round().toString() : '$value';

class _ChartPainter extends CustomPainter {
  const _ChartPainter({
    required this.variant,
    required this.series,
    required this.categories,
    required this.palette,
    required this.gridColor,
    required this.axisStyle,
    required this.showGrid,
    required this.showAxis,
    required this.textDirection,
  });

  final ChartVariant variant;
  final List<ChartSeries> series;
  final List<String>? categories;
  final List<Color> palette;
  final Color gridColor;
  final TextStyle axisStyle;
  final bool showGrid;
  final bool showAxis;
  final TextDirection textDirection;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.width <= 0 || size.height <= 0) return;
    if (variant == ChartVariant.pie || variant == ChartVariant.donut) {
      _paintCircular(canvas, size);
    } else {
      _paintCartesian(canvas, size);
    }
  }

  void _paintCircular(Canvas canvas, Size size) {
    final values = <(double, Color)>[];
    if (series.length == 1 && series.first.data.length > 1) {
      for (var i = 0; i < series.first.data.length; i++) {
        final v = series.first.data[i];
        if (v.isFinite && v > 0) {
          values.add((v, Chart._colorForSlot(palette, null, i)));
        }
      }
    } else {
      for (var i = 0; i < series.length; i++) {
        final s = series[i];
        var sum = 0.0;
        for (final v in s.data) {
          if (v.isFinite && v > 0) sum += v;
        }
        if (sum > 0) {
          values.add((sum, Chart._colorForSlot(palette, s.colorIndex, i)));
        }
      }
    }
    if (values.isEmpty) return;

    final total = values.fold<double>(0, (acc, e) => acc + e.$1);
    if (total <= 0) return;

    final center = Offset(size.width / 2, size.height / 2);
    final outerR = math.max(12.0, math.min(size.width, size.height) / 2 - 12);
    final innerR = variant == ChartVariant.donut ? outerR * 0.55 : 0.0;
    final outerRect = Rect.fromCircle(center: center, radius: outerR);
    final innerRect = Rect.fromCircle(center: center, radius: innerR);

    var startAngle = -math.pi / 2;
    for (final (value, color) in values) {
      final sweep = (value / total) * math.pi * 2;
      final paint = Paint()
        ..color = color
        ..style = PaintingStyle.fill;
      if (values.length == 1) {
        if (innerR > 0) {
          final ring = Path()
            ..fillType = PathFillType.evenOdd
            ..addOval(outerRect)
            ..addOval(innerRect);
          canvas.drawPath(ring, paint);
        } else {
          canvas.drawCircle(center, outerR, paint);
        }
        return;
      }
      final path = Path();
      if (innerR > 0) {
        final endAngle = startAngle + sweep;
        path
          ..moveTo(
            center.dx + outerR * math.cos(startAngle),
            center.dy + outerR * math.sin(startAngle),
          )
          ..arcTo(outerRect, startAngle, sweep, false)
          ..lineTo(
            center.dx + innerR * math.cos(endAngle),
            center.dy + innerR * math.sin(endAngle),
          )
          ..arcTo(innerRect, endAngle, -sweep, false)
          ..close();
      } else {
        path
          ..moveTo(center.dx, center.dy)
          ..arcTo(outerRect, startAngle, sweep, false)
          ..close();
      }
      canvas.drawPath(path, paint);
      startAngle += sweep;
    }
  }

  void _paintCartesian(Canvas canvas, Size size) {
    final domain = _computeDomain(series);
    final padLeft = showAxis ? 36.0 : 8.0;
    const padRight = 12.0;
    const padTop = 12.0;
    final padBottom = showAxis ? 24.0 : 8.0;
    final innerW = math.max(1.0, size.width - padLeft - padRight);
    final innerH = math.max(1.0, size.height - padTop - padBottom);
    final span = domain.max - domain.min == 0 ? 1.0 : domain.max - domain.min;

    if (showGrid) {
      final gridPaint = Paint()
        ..color = gridColor
        ..strokeWidth = 1.0
        ..style = PaintingStyle.stroke;
      for (var i = 0; i < domain.ticks.length; i++) {
        final y =
            padTop + (1 - i / math.max(1, domain.ticks.length - 1)) * innerH;
        canvas.drawLine(
          Offset(padLeft, y),
          Offset(size.width - padRight, y),
          gridPaint,
        );
      }
    }

    if (showAxis) {
      for (var i = 0; i < domain.ticks.length; i++) {
        final y =
            padTop + (1 - i / math.max(1, domain.ticks.length - 1)) * innerH;
        final painter = TextPainter(
          text: TextSpan(text: _formatTick(domain.ticks[i]), style: axisStyle),
          textDirection: textDirection,
          maxLines: 1,
        )..layout();
        painter.paint(
          canvas,
          Offset(
            math.max(0, padLeft - 6 - painter.width),
            y - painter.height / 2,
          ),
        );
      }
      if (categories != null && categories!.isNotEmpty) {
        final count = categories!.length;
        for (var i = 0; i < count; i++) {
          final x = variant == ChartVariant.bar
              ? padLeft + ((i + 0.5) / count) * innerW
              : count == 1
              ? padLeft + innerW / 2
              : padLeft + (i / (count - 1)) * innerW;
          final painter = TextPainter(
            text: TextSpan(text: categories![i], style: axisStyle),
            textDirection: textDirection,
            maxLines: 1,
          )..layout();
          final dx = (x - painter.width / 2)
              .clamp(0.0, math.max(0.0, size.width - painter.width))
              .toDouble();
          painter.paint(canvas, Offset(dx, size.height - painter.height - 2));
        }
      }
    }

    if (variant == ChartVariant.bar) {
      var groupCount = 0;
      for (final s in series) {
        if (s.data.length > groupCount) groupCount = s.data.length;
      }
      if (groupCount == 0 || series.isEmpty) return;
      final groupWidth = innerW / groupCount;
      final groupPad = groupWidth * 0.16;
      final barGap = series.length > 1 ? 2.0 : 0.0;
      final usable = math.max(1.0, groupWidth - groupPad * 2);
      final barW = math.max(
        2.0,
        (usable - barGap * (series.length - 1)) / series.length,
      );
      final baselineY = padTop + innerH;

      for (var sIdx = 0; sIdx < series.length; sIdx++) {
        final s = series[sIdx];
        final paint = Paint()
          ..color = Chart._colorForSlot(palette, s.colorIndex, sIdx)
          ..style = PaintingStyle.fill;
        for (var i = 0; i < s.data.length; i++) {
          final v = s.data[i].isFinite ? s.data[i] : domain.min;
          final ratio = ((v - domain.min) / span).clamp(0.0, 1.0);
          final h = math.max(2.0, ratio * innerH);
          final x =
              padLeft + i * groupWidth + groupPad + sIdx * (barW + barGap);
          final rect = Rect.fromLTWH(x, baselineY - h, barW, h);
          canvas.drawRRect(
            RRect.fromRectAndCorners(
              rect,
              topLeft: const Radius.circular(2),
              topRight: const Radius.circular(2),
            ),
            paint,
          );
        }
      }
      return;
    }

    for (var sIdx = 0; sIdx < series.length; sIdx++) {
      final s = series[sIdx];
      if (s.data.isEmpty) continue;
      final color = Chart._colorForSlot(palette, s.colorIndex, sIdx);
      final points = <Offset>[];
      for (var i = 0; i < s.data.length; i++) {
        final v = s.data[i].isFinite ? s.data[i] : domain.min;
        final x = s.data.length == 1
            ? padLeft + innerW / 2
            : padLeft + (i / (s.data.length - 1)) * innerW;
        final y = padTop + (1 - (v - domain.min) / span) * innerH;
        points.add(Offset(x, y));
      }

      if (variant == ChartVariant.area && points.isNotEmpty) {
        final baselineY = padTop + innerH;
        final areaPath = Path()..moveTo(points.first.dx, baselineY);
        for (final pt in points) {
          areaPath.lineTo(pt.dx, pt.dy);
        }
        areaPath
          ..lineTo(points.last.dx, baselineY)
          ..close();
        canvas.drawPath(
          areaPath,
          Paint()
            ..color = color.withValues(alpha: 0.2)
            ..style = PaintingStyle.fill,
        );
      }

      final linePaint = Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.0
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round;

      if (points.length == 1) {
        canvas.drawCircle(
          points.first,
          3.0,
          Paint()
            ..color = color
            ..style = PaintingStyle.fill,
        );
      } else {
        final path = Path()..moveTo(points.first.dx, points.first.dy);
        for (var i = 1; i < points.length; i++) {
          path.lineTo(points[i].dx, points[i].dy);
        }
        canvas.drawPath(path, linePaint);
      }
    }
  }

  @override
  bool shouldRepaint(_ChartPainter oldDelegate) =>
      variant != oldDelegate.variant ||
      gridColor != oldDelegate.gridColor ||
      axisStyle != oldDelegate.axisStyle ||
      showGrid != oldDelegate.showGrid ||
      showAxis != oldDelegate.showAxis ||
      textDirection != oldDelegate.textDirection ||
      !listEquals(series, oldDelegate.series) ||
      !listEquals(categories, oldDelegate.categories) ||
      !listEquals(palette, oldDelegate.palette);
}
