import 'dart:math' as math;
import 'dart:ui' show FontFeature, SemanticsRole;

import 'package:flutter/widgets.dart';

import 'defaults.dart';
import 'theme.dart';

enum ProgressRingSize { sm, md, lg }

/// A determinate circular progress indicator, from 0 to 1.
class ProgressRing extends StatelessWidget {
  const ProgressRing({
    super.key,
    required this.value,
    required this.label,
    this.size,
    this.showValue = false,
  });

  final double value;
  final String label;

  /// Without one, it is the closest [Defaults]' or `md`.
  final ProgressRingSize? size;
  final bool showValue;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final resolved =
        size ?? Defaults.of(context).progressRing.size ?? ProgressRingSize.md;
    final fraction = value.isFinite ? value.clamp(0.0, 1.0) : 0.0;
    final percent = (fraction * 100).round();
    final (diameter, strokeWidth) = switch (resolved) {
      ProgressRingSize.sm => (theme.sizes.progressRingSm, 3.0),
      ProgressRingSize.md => (theme.sizes.progressRingMd, 4.0),
      ProgressRingSize.lg => (theme.sizes.progressRingLg, 5.0),
    };
    final ring = CustomPaint(
      size: Size.square(diameter),
      painter: _ProgressRingPainter(
        fraction: fraction,
        strokeWidth: strokeWidth,
        trackColor: c.progressTrack,
        fillColor: c.progressFill,
      ),
    );
    final Widget visual;
    if (!showValue) {
      visual = ring;
    } else {
      final textStyle = theme
          .text(
            resolved == ProgressRingSize.lg
                ? theme.typography.label
                : theme.typography.footnote,
            c.textPrimary,
          )
          .copyWith(fontFeatures: const [FontFeature.tabularFigures()]);
      final percentText = ExcludeSemantics(
        child: Text(
          '$percent%',
          maxLines: 1,
          textScaler: resolved == ProgressRingSize.sm
              ? null
              : TextScaler.noScaling,
          style: textStyle,
        ),
      );
      if (resolved == ProgressRingSize.sm) {
        visual = Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.center,
          spacing: theme.space.s2,
          children: [ring, percentText],
        );
      } else {
        visual = SizedBox.square(
          dimension: diameter,
          child: Stack(
            alignment: Alignment.center,
            children: [ring, percentText],
          ),
        );
      }
    }
    return Semantics(
      container: true,
      role: SemanticsRole.progressBar,
      minValue: '0',
      maxValue: '100',
      label: label,
      value: '$percent%',
      child: visual,
    );
  }
}

class _ProgressRingPainter extends CustomPainter {
  const _ProgressRingPainter({
    required this.fraction,
    required this.strokeWidth,
    required this.trackColor,
    required this.fillColor,
  });

  final double fraction;
  final double strokeWidth;
  final Color trackColor;
  final Color fillColor;

  @override
  void paint(Canvas canvas, Size size) {
    final ring = (Offset.zero & size).deflate(strokeWidth / 2);
    final trackPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..color = trackColor;
    canvas.drawOval(ring, trackPaint);
    if (fraction <= 0) return;
    final fillPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round
      ..color = fillColor;
    canvas.drawArc(
      ring,
      -math.pi / 2,
      math.pi * 2 * fraction,
      false,
      fillPaint,
    );
  }

  @override
  bool shouldRepaint(_ProgressRingPainter old) =>
      fraction != old.fraction ||
      strokeWidth != old.strokeWidth ||
      trackColor != old.trackColor ||
      fillColor != old.fillColor;
}
