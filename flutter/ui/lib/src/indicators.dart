import 'dart:math' as math;
import 'dart:ui' show SemanticsRole;

import 'package:flutter/widgets.dart';

import 'button.dart' show ControlSize;
import 'defaults.dart';
import 'theme.dart';

class Divider extends StatelessWidget {
  const Divider({super.key});
  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return ExcludeSemantics(
      child: SizedBox(
        height: theme.border.widthThin,
        width: double.infinity,
        child: ColoredBox(color: theme.colors.borderDefault),
      ),
    );
  }
}

class ProgressBar extends StatelessWidget {
  const ProgressBar({super.key, required this.value, required this.label});
  final double value;
  final String label;
  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final fraction = value.isFinite ? value.clamp(0.0, 1.0) : 0.0;
    return Semantics(
      role: SemanticsRole.progressBar,
      minValue: "0",
      maxValue: "100",
      label: label,
      value: '${(fraction * 100).round()}%',
      child: ClipRRect(
        borderRadius: BorderRadius.circular(theme.radius.full),
        child: Container(
          height: theme.sizes.progress,
          color: theme.colors.progressTrack,
          alignment: AlignmentDirectional.centerStart,
          child: FractionallySizedBox(
            widthFactor: fraction,
            heightFactor: 1,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: theme.colors.progressFill,
                borderRadius: BorderRadius.circular(theme.radius.full),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class Spinner extends StatefulWidget {
  const Spinner({super.key, this.size, this.label, this.color});

  /// Without one, it is the closest [Defaults]' or `md`.
  final ControlSize? size;
  final String? label;
  final Color? color;
  @override
  State<Spinner> createState() => _SpinnerState();
}

class _SpinnerState extends State<Spinner> with SingleTickerProviderStateMixin {
  late final controller = AnimationController(vsync: this);
  bool? _reduced;
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final theme = AcmeTheme.of(context);
    final reduced = theme.reducedMotion;
    // The beat of the pulse too: reduced motion has none, for what stops then.
    final duration = theme.tokens.motion.durationPulse;
    if (_reduced == reduced && controller.duration == duration) return;
    _reduced = reduced;
    controller.duration = duration;
    controller.repeat(reverse: reduced);
  }

  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final diameter = switch (widget.size ??
        Defaults.of(context).spinner.size ??
        ControlSize.md) {
      ControlSize.sm => theme.sizes.spinnerSm,
      ControlSize.md => theme.sizes.spinnerMd,
      ControlSize.lg => theme.sizes.spinnerLg,
    };
    final arc = CustomPaint(
      size: Size.square(diameter),
      painter: _Arc(widget.color ?? theme.colors.textSecondary),
    );
    // The stationary arc pulses gently when rotation would be distracting.
    final drawing = RepaintBoundary(
      child: theme.reducedMotion
          ? FadeTransition(
              opacity: Tween<double>(begin: 1, end: .4).animate(controller),
              child: arc,
            )
          : RotationTransition(turns: controller, child: arc),
    );
    return widget.label == null
        ? ExcludeSemantics(child: drawing)
        : Semantics(
            role: SemanticsRole.loadingSpinner,
            label: widget.label,
            child: drawing,
          );
  }
}

class _Arc extends CustomPainter {
  const _Arc(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    final unit = size.shortestSide / 24;
    final ring = (Offset.zero & size).deflate(3 * unit);
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3 * unit;
    canvas.drawOval(
      ring,
      paint..color = color.withValues(alpha: color.a * .25),
    );
    canvas.drawArc(
      ring,
      -math.pi / 2,
      math.pi / 2,
      false,
      paint
        ..color = color
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(_Arc oldDelegate) => color != oldDelegate.color;
}

enum SkeletonShape { text, rect, circle }

class Skeleton extends StatefulWidget {
  const Skeleton({super.key, this.shape, this.width, this.height});

  /// Without one, it is the closest [Defaults]' or `text`.
  final SkeletonShape? shape;
  final double? width, height;
  @override
  State<Skeleton> createState() => _SkeletonState();
}

class _SkeletonState extends State<Skeleton>
    with SingleTickerProviderStateMixin {
  late final controller = AnimationController(vsync: this);
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final theme = AcmeTheme.of(context);
    final duration = theme.motion.durationPulse;
    if (theme.reducedMotion) {
      controller.stop();
      controller.value = 0;
    } else if (!controller.isAnimating || controller.duration != duration) {
      controller.duration = duration;
      controller.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final shape =
        widget.shape ??
        Defaults.of(context).skeleton.shape ??
        SkeletonShape.text;
    final circle = shape == SkeletonShape.circle;
    final h =
        widget.height ??
        (circle
            ? widget.width ?? theme.sizes.avatarMd
            : shape == SkeletonShape.text
            ? theme.space.s4
            : theme.space.s16);
    return ExcludeSemantics(
      child: RepaintBoundary(
        child: AnimatedBuilder(
          animation: controller,
          builder: (_, _) => Container(
            height: h,
            width: circle ? h : widget.width ?? double.infinity,
            decoration: BoxDecoration(
              color: Color.lerp(
                c.skeletonBackground,
                c.skeletonHighlight,
                controller.value,
              ),
              borderRadius: BorderRadius.circular(
                circle
                    ? theme.radius.full
                    : shape == SkeletonShape.rect
                    ? theme.radius.md
                    : theme.radius.sm,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
