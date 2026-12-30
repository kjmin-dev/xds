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

/// How much of the bar the part is that goes across one of unknown length.
const _passing = 2 / 5;

/// How far along something is, which [label] names. Without a [value] the work is of unknown
/// length: a part of the bar goes across it, or, where less motion is asked for, the whole bar has
/// a paler fill, and a screen reader hears no percentage.
class ProgressBar extends StatefulWidget {
  const ProgressBar({super.key, this.value, required this.label});

  /// How far along, from 0 to 1. Without one the work is of unknown length.
  final double? value;
  final String label;
  @override
  State<ProgressBar> createState() => _ProgressBarState();
}

class _ProgressBarState extends State<ProgressBar>
    with SingleTickerProviderStateMixin {
  late final _pass = AnimationController(vsync: this);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _follow();
  }

  @override
  void didUpdateWidget(ProgressBar old) {
    super.didUpdateWidget(old);
    _follow();
  }

  /// Keeps the part going while there is one.
  void _follow() {
    final theme = AcmeTheme.of(context);
    final duration = theme.motion.durationPulse;
    if (widget.value != null || theme.reducedMotion) {
      _pass.stop();
    } else if (!_pass.isAnimating || _pass.duration != duration) {
      _pass.duration = duration;
      _pass.repeat();
    }
  }

  @override
  void dispose() {
    _pass.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), fill = theme.colors.progressFill;
    final fraction = switch (widget.value) {
      final value? => value.isFinite ? value.clamp(0.0, 1.0) : 0.0,
      null => null,
    };
    final radius = BorderRadius.circular(theme.radius.full);
    return Semantics(
      // Flutter's progress bar has to have a value; its own bars of unknown length take this role.
      role: fraction == null
          ? SemanticsRole.loadingSpinner
          : SemanticsRole.progressBar,
      minValue: fraction == null ? null : "0",
      maxValue: fraction == null ? null : "100",
      label: widget.label,
      value: fraction == null ? null : '${(fraction * 100).round()}%',
      child: ClipRRect(
        borderRadius: radius,
        child: Container(
          height: theme.sizes.progress,
          color: theme.colors.progressTrack,
          alignment: AlignmentDirectional.centerStart,
          child: switch (fraction) {
            final fraction? => FractionallySizedBox(
              widthFactor: fraction,
              heightFactor: 1,
              child: DecoratedBox(
                decoration: BoxDecoration(color: fill, borderRadius: radius),
              ),
            ),
            null when theme.reducedMotion => SizedBox.expand(
              child: ColoredBox(color: fill.withValues(alpha: fill.a * .5)),
            ),
            null => RepaintBoundary(
              child: CustomPaint(
                size: Size.infinite,
                painter: _Pass(
                  _pass.drive(CurveTween(curve: theme.motion.easingStandard)),
                  fill,
                  Directionality.of(context),
                ),
              ),
            ),
          },
        ),
      ),
    );
  }
}

/// The part that comes in at the start of the bar and leaves at its end.
class _Pass extends CustomPainter {
  const _Pass(this.along, this.color, this.direction) : super(repaint: along);
  final Animation<double> along;
  final Color color;
  final TextDirection direction;

  @override
  void paint(Canvas canvas, Size size) {
    final width = size.width * _passing;
    final start = along.value * (size.width + width) - width;
    final left = direction == TextDirection.rtl
        ? size.width - start - width
        : start;
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(left, 0, width, size.height),
        Radius.circular(size.height / 2),
      ),
      Paint()..color = color,
    );
  }

  @override
  bool shouldRepaint(_Pass old) =>
      along != old.along || color != old.color || direction != old.direction;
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
