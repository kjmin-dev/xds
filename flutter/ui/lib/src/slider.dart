import 'dart:math' as math;

import 'package:flutter/gestures.dart' show DragStartBehavior;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;

import 'labels.dart';
import 'text.dart';
import 'theme.dart';

/// Lower and upper bounds chosen by [Slider.range].
@w.immutable
class SliderRange {
  const SliderRange(this.start, this.end);

  final double start;
  final double end;

  @override
  bool operator ==(Object other) =>
      other is SliderRange && other.start == start && other.end == end;

  @override
  int get hashCode => Object.hash(start, end);

  @override
  String toString() => 'SliderRange($start, $end)';
}

final _trailingZeros = RegExp(r'0+$');

int _decimals(double value) {
  if (!value.isFinite) return 0;
  final parts = value.toString().split('e');
  final digits = (parts.first.split('.').elementAtOrNull(1) ?? '')
      .replaceFirst(_trailingZeros, '')
      .length;
  return math
      .max(0, digits - (parts.length > 1 ? int.parse(parts[1]) : 0))
      .clamp(0, 15);
}

/// Work in units of the finest decimal so that 0.3 is a step of 0.1 and the last step fits.
double snapSlider(double raw, double min, double max, double step) {
  if (!min.isFinite) return 0.0;
  if (!raw.isFinite ||
      !max.isFinite ||
      !step.isFinite ||
      max <= min ||
      step <= 0) {
    return min;
  }
  final clamped = raw.clamp(min, max).toDouble();
  final scale = math
      .pow(
        10,
        [_decimals(min), _decimals(max), _decimals(step)].reduce(math.max),
      )
      .toDouble();
  final lo = (min * scale).round(),
      hi = (max * scale).round(),
      unit = (step * scale).round();
  if (unit == 0) return min;
  final index = ((clamped * scale - lo) / unit).round().clamp(
    0,
    (hi - lo) ~/ unit,
  );
  return (lo + index * unit) / scale;
}

class Slider extends w.StatefulWidget {
  const Slider({
    super.key,
    required this.label,
    required double this.value,
    required w.ValueChanged<double> this.onChanged,
    this.onChangeEnd,
    this.min = 0,
    this.max = 100,
    this.step = 1,
    this.disabled = false,
    this.showValue = false,
  }) : values = null,
       onValuesChanged = null,
       onValuesChangeEnd = null,
       assert(max >= min),
       assert(step > 0);

  /// A two-thumb range slider selecting lower and upper bounds without crossing.
  const Slider.range({
    super.key,
    required this.label,
    required SliderRange this.values,
    required w.ValueChanged<SliderRange> this.onValuesChanged,
    this.onValuesChangeEnd,
    this.min = 0,
    this.max = 100,
    this.step = 1,
    this.disabled = false,
    this.showValue = false,
  }) : value = null,
       onChanged = null,
       onChangeEnd = null,
       assert(max >= min),
       assert(step > 0);

  final String label;
  final double? value;
  final SliderRange? values;
  final double min, max, step;
  final bool disabled, showValue;
  final w.ValueChanged<double>? onChanged;
  final w.ValueChanged<SliderRange>? onValuesChanged;

  /// Called with the value once the person is done with a change: as a press or a drag ends, and
  /// after a key or a step of a screen reader, where that changed it.
  final w.ValueChanged<double>? onChangeEnd;

  /// The same as [onChangeEnd], for the bounds of a [Slider.range].
  final w.ValueChanged<SliderRange>? onValuesChangeEnd;

  @override
  w.State<Slider> createState() => _SliderState();
}

class _SliderState extends w.State<Slider> {
  bool focused = false;
  bool _focusedStart = false;
  bool _focusedEnd = false;
  int? _activeThumb;

  /// What the change that is still going on told the app last. Its end tells the same: the app may
  /// not have given it back by then.
  double? _changedTo;
  SliderRange? _changedBoundsTo;

  void _end() {
    final value = _changedTo, bounds = _changedBoundsTo;
    _changedTo = null;
    _changedBoundsTo = null;
    if (value != null) widget.onChangeEnd?.call(value);
    if (bounds != null) widget.onValuesChangeEnd?.call(bounds);
  }

  @override
  void didUpdateWidget(Slider old) {
    super.didUpdateWidget(old);
    if (widget.disabled && !old.disabled) {
      _activeThumb = null;
      // The drag under way moves nothing any more. The app can hear of it once this frame is built.
      w.WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _end();
      });
    }
  }

  @override
  w.Widget build(w.BuildContext context) {
    if (widget.values != null) return _buildRange(context);
    return _buildSingle(context);
  }

  w.Widget _buildSingle(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors, s = theme.sizes;
    final rtl = w.Directionality.of(context) == w.TextDirection.rtl;
    final rawCurrent = widget.value!;
    final current = rawCurrent.isFinite
        ? rawCurrent.clamp(widget.min, widget.max).toDouble()
        : widget.min;
    final span = widget.max - widget.min;
    final fraction = span <= 0 || !span.isFinite
        ? 0.0
        : ((current - widget.min) / span).clamp(0.0, 1.0).toDouble();
    final precision = math.max(_decimals(widget.min), _decimals(widget.step));
    final display = current.toStringAsFixed(precision);
    void set(double raw) {
      final next = snapSlider(raw, widget.min, widget.max, widget.step);
      if (!widget.disabled && (!rawCurrent.isFinite || next != current)) {
        _changedTo = next;
        widget.onChanged?.call(next);
      }
    }

    void step(double raw) {
      set(raw);
      _end();
    }

    final inc = snapSlider(
          current + widget.step,
          widget.min,
          widget.max,
          widget.step,
        ),
        dec = snapSlider(
          current - widget.step,
          widget.min,
          widget.max,
          widget.step,
        );
    return w.Semantics(
      slider: true,
      label: widget.label,
      value: display,
      enabled: !widget.disabled,
      increasedValue: inc.toStringAsFixed(precision),
      decreasedValue: dec.toStringAsFixed(precision),
      onIncrease: widget.disabled || inc == current ? null : () => step(inc),
      onDecrease: widget.disabled || dec == current ? null : () => step(dec),
      child: w.ExcludeSemantics(
        child: w.Column(
          mainAxisSize: w.MainAxisSize.min,
          crossAxisAlignment: w.CrossAxisAlignment.stretch,
          children: [
            w.Row(
              mainAxisAlignment: w.MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  widget.label,
                  variant: TextVariant.label,
                  tone: TextTone.inherit,
                ),
                if (widget.showValue)
                  Text(
                    display,
                    variant: TextVariant.detail,
                    tone: TextTone.secondary,
                  ),
              ],
            ),
            w.CallbackShortcuts(
              bindings: {
                w.SingleActivator(LogicalKeyboardKey.arrowRight): () =>
                    step(rtl ? dec : inc),
                w.SingleActivator(LogicalKeyboardKey.arrowLeft): () =>
                    step(rtl ? inc : dec),
                w.SingleActivator(LogicalKeyboardKey.arrowUp): () => step(inc),
                w.SingleActivator(LogicalKeyboardKey.arrowDown): () =>
                    step(dec),
                w.SingleActivator(LogicalKeyboardKey.home): () =>
                    step(widget.min),
                w.SingleActivator(LogicalKeyboardKey.end): () =>
                    step(widget.max),
              },
              child: w.FocusableActionDetector(
                enabled: !widget.disabled,
                onShowFocusHighlight: (f) => setState(() => focused = f),
                child: w.LayoutBuilder(
                  builder: (context, box) {
                    final travel = box.maxWidth.isFinite
                        ? math.max(0.0, box.maxWidth - s.sliderThumb)
                        : 0.0;
                    void move(double x) {
                      final along = travel == 0
                          ? 0.0
                          : ((x - s.sliderThumb / 2) / travel).clamp(0.0, 1.0);
                      set(
                        widget.min +
                            (rtl ? 1 - along : along) *
                                (widget.max - widget.min),
                      );
                    }

                    return w.GestureDetector(
                      behavior: w.HitTestBehavior.opaque,
                      onTapUp: widget.disabled
                          ? null
                          : (d) {
                              move(d.localPosition.dx);
                              _end();
                            },
                      onHorizontalDragStart: widget.disabled
                          ? null
                          : (d) => move(d.localPosition.dx),
                      onHorizontalDragUpdate: widget.disabled
                          ? null
                          : (d) => move(d.localPosition.dx),
                      onHorizontalDragEnd: widget.disabled
                          ? null
                          : (_) => _end(),
                      onHorizontalDragCancel: widget.disabled ? null : _end,
                      child: w.SizedBox(
                        height: s.targetMin,
                        child: w.Stack(
                          alignment: w.Alignment.center,
                          children: [
                            w.Container(
                              height: s.sliderTrack,
                              decoration: w.BoxDecoration(
                                color: c.sliderTrack,
                                borderRadius: w.BorderRadius.circular(
                                  theme.radius.full,
                                ),
                              ),
                              alignment: w.AlignmentDirectional.centerStart,
                              child: w.FractionallySizedBox(
                                widthFactor: fraction,
                                heightFactor: 1,
                                child: w.DecoratedBox(
                                  decoration: w.BoxDecoration(
                                    color: widget.disabled
                                        ? c.sliderDisabledFill
                                        : c.sliderFill,
                                    borderRadius: w.BorderRadius.circular(
                                      theme.radius.full,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            w.PositionedDirectional(
                              start: travel * fraction,
                              child: w.Container(
                                width: s.sliderThumb,
                                height: s.sliderThumb,
                                decoration: w.BoxDecoration(
                                  color: c.sliderThumb,
                                  shape: w.BoxShape.circle,
                                  border: w.Border.all(
                                    color: focused
                                        ? c.borderFocus
                                        : c.sliderThumbBorder,
                                    width: theme.border.widthThick,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  w.Widget _buildRange(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors, s = theme.sizes;
    final labels = Labels.of(context);
    final rtl = w.Directionality.of(context) == w.TextDirection.rtl;
    final rawStart = widget.values!.start;
    final rawEnd = widget.values!.end;
    final rawA = rawStart.isFinite
        ? rawStart.clamp(widget.min, widget.max).toDouble()
        : widget.min;
    final rawB = rawEnd.isFinite
        ? rawEnd.clamp(widget.min, widget.max).toDouble()
        : widget.max;
    final start = math.min(rawA, rawB), end = math.max(rawA, rawB);
    final span = widget.max - widget.min;
    final startFraction = span <= 0 || !span.isFinite
        ? 0.0
        : ((start - widget.min) / span).clamp(0.0, 1.0).toDouble();
    final endFraction = span <= 0 || !span.isFinite
        ? 0.0
        : ((end - widget.min) / span).clamp(0.0, 1.0).toDouble();
    final precision = math.max(_decimals(widget.min), _decimals(widget.step));
    final startText = start.toStringAsFixed(precision);
    final endText = end.toStringAsFixed(precision);
    final display = '$startText – $endText';

    void setStart(double raw) {
      if (widget.disabled) return;
      final snapped = snapSlider(raw, widget.min, widget.max, widget.step);
      final next = math.min(snapped, end);
      if (!rawStart.isFinite || !rawEnd.isFinite || next != start) {
        final bounds = _changedBoundsTo = SliderRange(next, end);
        widget.onValuesChanged?.call(bounds);
      }
    }

    void setEnd(double raw) {
      if (widget.disabled) return;
      final snapped = snapSlider(raw, widget.min, widget.max, widget.step);
      final next = math.max(snapped, start);
      if (!rawStart.isFinite || !rawEnd.isFinite || next != end) {
        final bounds = _changedBoundsTo = SliderRange(start, next);
        widget.onValuesChanged?.call(bounds);
      }
    }

    final startInc = math.min(
      snapSlider(start + widget.step, widget.min, widget.max, widget.step),
      end,
    );
    final startDec = snapSlider(
      start - widget.step,
      widget.min,
      widget.max,
      widget.step,
    );
    final endInc = snapSlider(
      end + widget.step,
      widget.min,
      widget.max,
      widget.step,
    );
    final endDec = math.max(
      snapSlider(end - widget.step, widget.min, widget.max, widget.step),
      start,
    );

    w.Widget thumb({
      required double travel,
      required double fraction,
      required String thumbLabel,
      required String valueText,
      required double current,
      required double inc,
      required double dec,
      required double homeValue,
      required double endValue,
      required bool isFocused,
      required w.ValueChanged<bool> onFocusChanged,
      required void Function(double) step,
    }) => w.PositionedDirectional(
      start: travel * fraction,
      top: 0,
      bottom: 0,
      child: w.Semantics(
        slider: true,
        label: thumbLabel,
        value: valueText,
        enabled: !widget.disabled,
        increasedValue: inc.toStringAsFixed(precision),
        decreasedValue: dec.toStringAsFixed(precision),
        onIncrease: widget.disabled || inc == current ? null : () => step(inc),
        onDecrease: widget.disabled || dec == current ? null : () => step(dec),
        child: w.CallbackShortcuts(
          bindings: {
            w.SingleActivator(LogicalKeyboardKey.arrowRight): () =>
                step(rtl ? dec : inc),
            w.SingleActivator(LogicalKeyboardKey.arrowLeft): () =>
                step(rtl ? inc : dec),
            w.SingleActivator(LogicalKeyboardKey.arrowUp): () => step(inc),
            w.SingleActivator(LogicalKeyboardKey.arrowDown): () => step(dec),
            w.SingleActivator(LogicalKeyboardKey.home): () => step(homeValue),
            w.SingleActivator(LogicalKeyboardKey.end): () => step(endValue),
          },
          child: w.FocusableActionDetector(
            enabled: !widget.disabled,
            onShowFocusHighlight: onFocusChanged,
            child: w.Center(
              child: w.Container(
                width: s.sliderThumb,
                height: s.sliderThumb,
                decoration: w.BoxDecoration(
                  color: c.sliderThumb,
                  shape: w.BoxShape.circle,
                  border: w.Border.all(
                    color: isFocused ? c.borderFocus : c.sliderThumbBorder,
                    width: theme.border.widthThick,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );

    return w.Column(
      mainAxisSize: w.MainAxisSize.min,
      crossAxisAlignment: w.CrossAxisAlignment.stretch,
      children: [
        w.ExcludeSemantics(
          child: w.Row(
            mainAxisAlignment: w.MainAxisAlignment.spaceBetween,
            children: [
              Text(
                widget.label,
                variant: TextVariant.label,
                tone: TextTone.inherit,
              ),
              if (widget.showValue)
                Text(
                  display,
                  variant: TextVariant.detail,
                  tone: TextTone.secondary,
                ),
            ],
          ),
        ),
        w.LayoutBuilder(
          builder: (context, box) {
            final travel = box.maxWidth.isFinite
                ? math.max(0.0, box.maxWidth - s.sliderThumb)
                : 0.0;
            double valueAt(double x) {
              final along = travel == 0
                  ? 0.0
                  : ((x - s.sliderThumb / 2) / travel).clamp(0.0, 1.0);
              return widget.min + (rtl ? 1 - along : along) * span;
            }

            int? pickThumb(double raw, {required bool allowDefer}) {
              final dStart = (raw - start).abs();
              final dEnd = (raw - end).abs();
              if (dStart < dEnd) return 0;
              if (dEnd < dStart) return 1;
              if (start == end) {
                if (start <= widget.min) return 1;
                if (end >= widget.max) return 0;
                // Wait for the drag's direction when both thumbs meet mid-track.
                if (allowDefer && dStart <= 1e-9) return null;
                return raw < start ? 0 : 1;
              }
              if (raw < start || start >= widget.max) return 0;
              return 1;
            }

            void moveThumb(int thumbIndex, double x) {
              final raw = valueAt(x);
              if (thumbIndex == 0) {
                setStart(raw);
              } else {
                setEnd(raw);
              }
            }

            return w.GestureDetector(
              behavior: w.HitTestBehavior.opaque,
              dragStartBehavior: DragStartBehavior.down,
              onTapUp: widget.disabled
                  ? null
                  : (d) {
                      final raw = valueAt(d.localPosition.dx);
                      if (pickThumb(raw, allowDefer: false)
                          case final target?) {
                        moveThumb(target, d.localPosition.dx);
                        _end();
                      }
                    },
              onHorizontalDragStart: widget.disabled
                  ? null
                  : (d) {
                      final raw = valueAt(d.localPosition.dx);
                      _activeThumb = pickThumb(raw, allowDefer: true);
                      if (_activeThumb case final active?) {
                        moveThumb(active, d.localPosition.dx);
                      }
                    },
              onHorizontalDragUpdate: widget.disabled
                  ? null
                  : (d) {
                      var active = _activeThumb;
                      if (active == null) {
                        final raw = valueAt(d.localPosition.dx);
                        active = pickThumb(raw, allowDefer: true);
                        if (active == null) return;
                        _activeThumb = active;
                      }
                      moveThumb(active, d.localPosition.dx);
                    },
              onHorizontalDragEnd: widget.disabled
                  ? null
                  : (_) {
                      _activeThumb = null;
                      _end();
                    },
              onHorizontalDragCancel: widget.disabled
                  ? null
                  : () {
                      _activeThumb = null;
                      _end();
                    },
              child: w.SizedBox(
                height: s.targetMin,
                child: w.Stack(
                  alignment: w.Alignment.center,
                  children: [
                    w.Container(
                      height: s.sliderTrack,
                      decoration: w.BoxDecoration(
                        color: c.sliderTrack,
                        borderRadius: w.BorderRadius.circular(
                          theme.radius.full,
                        ),
                      ),
                    ),
                    w.PositionedDirectional(
                      start: s.sliderThumb / 2 + travel * startFraction,
                      width: math.max(
                        0.0,
                        travel * (endFraction - startFraction),
                      ),
                      child: w.Container(
                        height: s.sliderTrack,
                        decoration: w.BoxDecoration(
                          color: widget.disabled
                              ? c.sliderDisabledFill
                              : c.sliderFill,
                          borderRadius: w.BorderRadius.circular(
                            theme.radius.full,
                          ),
                        ),
                      ),
                    ),
                    thumb(
                      travel: travel,
                      fraction: startFraction,
                      thumbLabel: '${widget.label}, ${labels.start}',
                      valueText: startText,
                      current: start,
                      inc: startInc,
                      dec: startDec,
                      homeValue: widget.min,
                      endValue: end,
                      isFocused: _focusedStart,
                      onFocusChanged: (f) => setState(() => _focusedStart = f),
                      step: (raw) {
                        setStart(raw);
                        _end();
                      },
                    ),
                    thumb(
                      travel: travel,
                      fraction: endFraction,
                      thumbLabel: '${widget.label}, ${labels.end}',
                      valueText: endText,
                      current: end,
                      inc: endInc,
                      dec: endDec,
                      homeValue: start,
                      endValue: widget.max,
                      isFocused: _focusedEnd,
                      onFocusChanged: (f) => setState(() => _focusedEnd = f),
                      step: (raw) {
                        setEnd(raw);
                        _end();
                      },
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ],
    );
  }
}
