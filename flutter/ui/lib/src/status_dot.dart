import 'package:flutter/widgets.dart' hide Text;

import 'defaults.dart';
import 'text.dart';
import 'theme.dart';

enum StatusDotTone { neutral, accent, success, warning, danger }

enum StatusDotSize { sm, md, lg }

/// Compact semantic status indicator dot with optional reduced-motion-aware pulse and label.
class StatusDot extends StatefulWidget {
  const StatusDot({
    super.key,
    this.tone,
    this.size,
    this.pulse = false,
    this.label,
  });

  /// Without one, it is the closest [Defaults]' or `neutral`.
  final StatusDotTone? tone;

  /// Without one, it is the closest [Defaults]' or `md`.
  final StatusDotSize? size;
  final bool pulse;
  final String? label;

  @override
  State<StatusDot> createState() => _StatusDotState();
}

class _StatusDotState extends State<StatusDot>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(vsync: this);

  void _syncAnimation() {
    final theme = AcmeTheme.of(context);
    final disableAnimations =
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
        theme.reducedMotion;
    final duration = theme.motion.durationPulse;
    if (!widget.pulse || disableAnimations) {
      _controller
        ..stop()
        ..value = 0;
    } else if (!_controller.isAnimating || _controller.duration != duration) {
      _controller
        ..duration = duration
        ..repeat();
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _syncAnimation();
  }

  @override
  void didUpdateWidget(StatusDot oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.pulse != widget.pulse) {
      _syncAnimation();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final defaults = Defaults.of(context).statusDot;
    final resolvedTone = widget.tone ?? defaults.tone ?? StatusDotTone.neutral;
    final resolvedSize = widget.size ?? defaults.size ?? StatusDotSize.md;
    final disableAnimations =
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
        theme.reducedMotion;
    final showPulse = widget.pulse && !disableAnimations;

    final dotColor = switch (resolvedTone) {
      StatusDotTone.accent => c.textAccent,
      StatusDotTone.success => c.statusSuccess,
      StatusDotTone.warning => c.statusWarning,
      StatusDotTone.danger => c.statusDanger,
      StatusDotTone.neutral => c.textSecondary,
    };
    final diameter = switch (resolvedSize) {
      StatusDotSize.sm => 6.0,
      StatusDotSize.md => 8.0,
      StatusDotSize.lg => 10.0,
    };

    final dot = SizedBox(
      width: diameter,
      height: diameter,
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: [
          if (showPulse)
            RepaintBoundary(
              child: AnimatedBuilder(
                animation: _controller,
                builder: (_, _) {
                  final t = (_controller.value / 0.7).clamp(0.0, 1.0);
                  final scale = 1.0 + 1.2 * t;
                  final opacity = 0.5 * (1.0 - t);
                  return Transform.scale(
                    scale: scale,
                    child: Opacity(
                      opacity: opacity,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: dotColor,
                          shape: BoxShape.circle,
                        ),
                        child: SizedBox(width: diameter, height: diameter),
                      ),
                    ),
                  );
                },
              ),
            ),
          DecoratedBox(
            decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle),
            child: SizedBox(width: diameter, height: diameter),
          ),
        ],
      ),
    );

    if (widget.label case final text?) {
      return Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        spacing: theme.space.s2,
        children: [
          ExcludeSemantics(child: dot),
          Text(text, variant: TextVariant.detail, tone: TextTone.primary),
        ],
      );
    }
    return dot;
  }
}
