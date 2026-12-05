import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart';
import 'defaults.dart';
import 'icon.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

class Rating extends StatefulWidget {
  const Rating({
    super.key,
    required this.label,
    this.value,
    this.max = 5,
    this.allowHalf = false,
    this.size,
    this.readOnly = false,
    this.disabled = false,
    this.onChanged,
  });
  final String label;
  final double? value;
  final int max;
  final bool allowHalf, readOnly, disabled;
  final ControlSize? size;
  final ValueChanged<double>? onChanged;
  @override
  State<Rating> createState() => _RatingState();
}

class _RatingState extends State<Rating> {
  double own = 0;
  bool focused = false;
  int get count => math.max(1, widget.max);
  double get step => widget.allowHalf ? 0.5 : 1;
  bool get active => !widget.disabled && !widget.readOnly;
  double normalize(double n) =>
      ((n.isFinite ? n : 0).clamp(0, count) / step).round() * step;
  double get current => normalize(widget.value ?? own);

  /// What a screen reader says for [n] stars: "3 / 5" and "2.5 / 5", as on the web, where a
  /// double's own text would read "3.0".
  String spoken(double n) =>
      '${n == n.truncateToDouble() ? n.toInt() : n} / $count';
  void choose(double n) {
    final next = normalize(n);
    if (!active || next == current) return;
    if (widget.value == null) setState(() => own = next);
    widget.onChanged?.call(next);
  }

  @override
  Widget build(BuildContext context) {
    final t = AcmeTheme.of(context), c = t.colors;
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final size = switch (widget.size ??
        Defaults.of(context).rating.size ??
        ControlSize.md) {
      ControlSize.sm => IconSize.sm,
      ControlSize.md => IconSize.md,
      ControlSize.lg => IconSize.lg,
    };
    final target = math.max(t.sizes.targetMin, switch (size) {
      IconSize.sm => t.sizes.iconSm,
      IconSize.lg => t.sizes.iconLg,
      _ => t.sizes.iconMd,
    });
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(widget.label, style: t.text(t.typography.label, c.textPrimary)),
        Semantics(
          label: widget.label,
          value: spoken(current),
          enabled: !widget.disabled,
          increasedValue: active && current < count
              ? spoken(normalize(current + step))
              : null,
          decreasedValue: active && current > 0
              ? spoken(normalize(current - step))
              : null,
          onIncrease: active && current < count
              ? () => choose(current + step)
              : null,
          onDecrease: active && current > 0
              ? () => choose(current - step)
              : null,
          child: Focus(
            canRequestFocus: active,
            onFocusChange: (v) => setState(() => focused = v),
            onKeyEvent: (node, event) {
              if (!active || event is KeyUpEvent) return KeyEventResult.ignored;
              if (event.logicalKey == LogicalKeyboardKey.arrowRight) {
                choose(current + (rtl ? -step : step));
              } else if (event.logicalKey == LogicalKeyboardKey.arrowLeft) {
                choose(current + (rtl ? step : -step));
              } else if (event.logicalKey == LogicalKeyboardKey.home) {
                choose(0);
              } else if (event.logicalKey == LogicalKeyboardKey.end) {
                choose(count.toDouble());
              } else {
                return KeyEventResult.ignored;
              }
              return KeyEventResult.handled;
            },
            child: DecoratedBox(
              decoration: BoxDecoration(
                border: focused
                    ? Border.all(color: c.borderFocus, width: t.focus.width)
                    : null,
              ),
              child: Wrap(
                children: [
                  for (var i = 0; i < count; i++)
                    GestureDetector(
                      behavior: HitTestBehavior.opaque,
                      excludeFromSemantics: true,
                      onTapUp: active
                          ? (details) {
                              final leading =
                                  (details.localPosition.dx < target / 2) !=
                                  rtl;
                              choose(
                                i + (widget.allowHalf && leading ? 0.5 : 1.0),
                              );
                            }
                          : null,
                      child: SizedBox(
                        width: target,
                        height: target,
                        child: Stack(
                          alignment: Alignment.center,
                          children: [
                            Icon(
                              IconName.star,
                              size: size,
                              filled: current >= i + 1,
                              color: widget.disabled
                                  ? c.ratingDisabled
                                  : current >= i + 1
                                  ? c.ratingFilled
                                  : c.ratingEmpty,
                            ),
                            if (current == i + 0.5)
                              Icon(
                                IconName.starHalf,
                                size: size,
                                filled: true,
                                directional: true,
                                color: widget.disabled
                                    ? c.ratingDisabled
                                    : c.ratingFilled,
                              ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}
