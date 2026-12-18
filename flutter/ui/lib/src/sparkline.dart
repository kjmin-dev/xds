import 'dart:math' as math;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/widgets.dart';

import 'defaults.dart';
import 'theme.dart';

enum SparklineVariant { line, bar }

enum SparklineTone { accent, success, danger, neutral }

/// Renders an inline compact trend line or mini bar chart without axes or legends.
class Sparkline extends StatelessWidget {
  const Sparkline({
    super.key,
    required this.data,
    required this.label,
    this.variant,
    this.tone,
    this.width = 96,
    this.height = 28,
  });

  final List<double> data;
  final String label;

  /// Without one, it is the closest [Defaults]' or `line`.
  final SparklineVariant? variant;

  /// Without one, it is the closest [Defaults]' or `accent`.
  final SparklineTone? tone;
  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final defaults = Defaults.of(context).sparkline;
    final resolvedVariant =
        variant ?? defaults.variant ?? SparklineVariant.line;
    final resolvedTone = tone ?? defaults.tone ?? SparklineTone.accent;
    final color = switch (resolvedTone) {
      SparklineTone.success => c.statusSuccess,
      SparklineTone.danger => c.statusDanger,
      SparklineTone.neutral => c.textSecondary,
      SparklineTone.accent => c.textAccent,
    };

    return Semantics(
      label: label,
      image: true,
      child: CustomPaint(
        size: Size(width, height),
        painter: _SparklinePainter(
          data: data,
          variant: resolvedVariant,
          color: color,
        ),
      ),
    );
  }
}

class _SparklinePainter extends CustomPainter {
  const _SparklinePainter({
    required this.data,
    required this.variant,
    required this.color,
  });

  final List<double> data;
  final SparklineVariant variant;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final finite = [
      for (final v in data)
        if (v.isFinite) v,
    ];
    if (finite.isEmpty || size.width <= 0 || size.height <= 0) return;

    if (variant == SparklineVariant.bar) {
      var minVal = 0.0;
      var maxVal = finite.first;
      for (final v in finite) {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
      final span = maxVal - minVal;
      final gap = finite.length > 1 ? 2.0 : 0.0;
      final barWidth = math.max(
        1.0,
        (size.width - gap * (finite.length - 1)) / finite.length,
      );
      final paint = Paint()
        ..color = color
        ..style = PaintingStyle.fill;
      for (var i = 0; i < finite.length; i++) {
        final ratio = span == 0
            ? 0.5
            : math.max(0.08, (finite[i] - minVal) / span);
        final barHeight = math.max(2.0, ratio * size.height);
        final rect = Rect.fromLTWH(
          i * (barWidth + gap),
          size.height - barHeight,
          barWidth,
          barHeight,
        );
        canvas.drawRRect(
          RRect.fromRectAndRadius(rect, const Radius.circular(1)),
          paint,
        );
      }
      return;
    }

    const pad = 2.0;
    final innerW = math.max(1.0, size.width - pad * 2);
    final innerH = math.max(1.0, size.height - pad * 2);
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.75
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final path = Path();
    if (finite.length == 1) {
      final midY = pad + innerH / 2;
      path
        ..moveTo(pad, midY)
        ..lineTo(size.width - pad, midY);
    } else {
      var minVal = finite.first;
      var maxVal = finite.first;
      for (final v in finite) {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
      final span = maxVal - minVal;
      for (var i = 0; i < finite.length; i++) {
        final x = pad + (i / (finite.length - 1)) * innerW;
        final ratio = span == 0 ? 0.5 : (finite[i] - minVal) / span;
        final y = pad + (1 - ratio) * innerH;
        if (i == 0) {
          path.moveTo(x, y);
        } else {
          path.lineTo(x, y);
        }
      }
    }
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(_SparklinePainter oldDelegate) =>
      variant != oldDelegate.variant ||
      color != oldDelegate.color ||
      !listEquals(data, oldDelegate.data);
}
