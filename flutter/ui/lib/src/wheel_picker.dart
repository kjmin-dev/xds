import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;

import 'haptics.dart';
import 'text.dart';
import 'theme.dart';

/// One selectable option in a [WheelPicker].
@w.immutable
final class WheelOption {
  const WheelOption({
    required this.value,
    required this.label,
    this.disabled = false,
  });

  final String value;
  final String label;

  /// Whether the wheel passes over the option and never settles on it.
  final bool disabled;
}

/// How many options are in sight.
const _rows = 5;

/// Touch-oriented vertical drum selector for choosing one value from an ordered list of options.
/// It turns under the finger and settles on an option, passing over the disabled ones, which it
/// then reports to [onChanged]; a [value] the app changes turns it. The arrow keys and assistive
/// technology step through the options.
class WheelPicker extends w.StatefulWidget {
  const WheelPicker({
    super.key,
    required this.label,
    required this.options,
    required this.value,
    this.disabled = false,
    this.onChanged,
  });

  final String label;
  final List<WheelOption> options;
  final String value;
  final bool disabled;
  final w.ValueChanged<String>? onChanged;

  @override
  w.State<WheelPicker> createState() => _WheelPickerState();
}

class _WheelPickerState extends w.State<WheelPicker> {
  late final _wheel = w.FixedExtentScrollController(
    initialItem: _chosen < 0 ? 0 : _chosen,
  );

  /// The option in the middle, and the way the wheel last turned.
  late int _middle = _wheel.initialItem;
  int _way = 1;
  bool _fingered = false, _focused = false;

  int get _chosen =>
      widget.options.indexWhere((option) => option.value == widget.value);

  /// How tall an option is: a row of the list, and what a larger text adds to its line.
  double _extent = 0;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final theme = AcmeTheme.of(context), body = theme.typography.body;
    final grown =
        (w.MediaQuery.textScalerOf(context).scale(body.fontSize!) -
            body.fontSize!) *
        (body.height ?? 1);
    final extent = theme.sizes.listRowCompact + math.max(0, grown);
    if (extent == _extent) return;
    _extent = extent;
    // The wheel keeps how far it is turned in pixels, which is at another option once the
    // options have another height.
    if (_wheel.hasClients) _wheel.position.correctPixels(_middle * extent);
  }

  @override
  void didUpdateWidget(WheelPicker oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.value != widget.value ||
        oldWidget.options.length != widget.options.length) {
      _follow();
    }
  }

  @override
  void dispose() {
    _wheel.dispose();
    super.dispose();
  }

  /// Turns the wheel to the app's value, once the options are laid out.
  void _follow() => w.WidgetsBinding.instance.addPostFrameCallback((_) {
    if (mounted && _chosen >= 0) _turn(_chosen);
  });

  void _turn(int index) {
    if (!_wheel.hasClients || _wheel.selectedItem == index && _atRest) return;
    final theme = AcmeTheme.of(context);
    if (theme.reducedMotion) {
      _wheel.jumpToItem(index);
    } else {
      unawaited(
        _wheel.animateToItem(
          index,
          duration: theme.motion.durationNormal,
          curve: theme.motion.easingStandard,
        ),
      );
    }
  }

  bool get _atRest =>
      (_wheel.offset - _wheel.selectedItem * _extent).abs() < 0.5;

  /// The closest option to [index] that can be chosen, the way the wheel turns first.
  int? _open(int index) {
    final options = widget.options;
    for (var by = 0; by < options.length; by++) {
      for (final at in [index + by * _way, index - by * _way]) {
        if (at >= 0 && at < options.length && !options[at].disabled) return at;
      }
    }
    return null;
  }

  // The wheel stops on an option by itself. It also stops under a finger that holds it, which is
  // no choice yet.
  bool _stopped(w.ScrollEndNotification _) {
    if (!_fingered || !_atRest) return false;
    final at = _wheel.selectedItem;
    final open = _open(at);
    if (open == null) return false;
    // Not from within the notification: the wheel is still ending its turn.
    scheduleMicrotask(() {
      if (!mounted) return;
      if (open != at) {
        _turn(open);
        return;
      }
      _fingered = false;
      _choose(open);
    });
    return false;
  }

  void _choose(int index) {
    final value = widget.options[index].value;
    if (value == widget.value) return;
    widget.onChanged?.call(value);
    // An app that keeps its value has the wheel back at it.
    _follow();
  }

  void _step(int by) {
    final from = _chosen < 0 ? _middle : _chosen;
    for (var at = from + by; at >= 0 && at < widget.options.length; at += by) {
      if (widget.options[at].disabled) continue;
      triggerAcmeHaptic(AcmeHaptic.selection);
      _choose(at);
      return;
    }
  }

  String? _beside(int by) {
    final from = _chosen < 0 ? _middle : _chosen;
    for (var at = from + by; at >= 0 && at < widget.options.length; at += by) {
      if (!widget.options[at].disabled) return widget.options[at].label;
    }
    return null;
  }

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final colors = theme.colors;
    final options = widget.options, off = widget.disabled;
    final extent = _extent;
    final next = off ? null : _beside(1), previous = off ? null : _beside(-1);

    final wheel = w.SizedBox(
      height: extent * _rows,
      child: w.Stack(
        children: [
          w.Center(
            child: w.Container(
              height: extent,
              decoration: w.BoxDecoration(
                border: w.Border.symmetric(
                  horizontal: w.BorderSide(
                    color: colors.borderStrong,
                    width: theme.border.widthThin,
                  ),
                ),
              ),
            ),
          ),
          w.NotificationListener<w.ScrollNotification>(
            onNotification: (notice) {
              if (notice is w.ScrollStartNotification &&
                  notice.dragDetails != null) {
                _fingered = true;
              }
              return notice is w.ScrollEndNotification && _stopped(notice);
            },
            child: w.ListWheelScrollView.useDelegate(
              controller: _wheel,
              itemExtent: extent,
              physics: off
                  ? const w.NeverScrollableScrollPhysics()
                  : const w.FixedExtentScrollPhysics(),
              diameterRatio: 1.6,
              onSelectedItemChanged: (index) {
                _way = index < _middle ? -1 : 1;
                setState(() => _middle = index);
                if (_fingered) triggerAcmeHaptic(AcmeHaptic.selection);
              },
              childDelegate: w.ListWheelChildBuilderDelegate(
                childCount: options.length,
                builder: (_, index) {
                  final option = options[index];
                  return w.GestureDetector(
                    behavior: w.HitTestBehavior.opaque,
                    onTap: off || option.disabled
                        ? null
                        : () {
                            _fingered = true;
                            index == _middle ? _choose(index) : _turn(index);
                          },
                    child: w.Center(
                      child: w.Text(
                        option.label,
                        maxLines: 1,
                        overflow: w.TextOverflow.ellipsis,
                        style: theme.text(
                          index == _middle
                              ? theme.typography.bodyStrong
                              : theme.typography.body,
                          off || option.disabled
                              ? colors.textDisabled
                              : index == _middle
                              ? colors.textPrimary
                              : colors.textSecondary,
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );

    return w.Column(
      mainAxisSize: w.MainAxisSize.min,
      crossAxisAlignment: w.CrossAxisAlignment.stretch,
      spacing: theme.space.s1,
      children: [
        w.ExcludeSemantics(
          child: Text(
            widget.label,
            variant: TextVariant.label,
            tone: TextTone.primary,
          ),
        ),
        w.Semantics(
          container: true,
          excludeSemantics: true,
          enabled: !off,
          label: widget.label,
          value: _chosen < 0 ? '' : options[_chosen].label,
          increasedValue: next,
          decreasedValue: previous,
          onIncrease: next == null ? null : () => _step(1),
          onDecrease: previous == null ? null : () => _step(-1),
          child: w.CallbackShortcuts(
            bindings: off
                ? const {}
                : {
                    const w.SingleActivator(LogicalKeyboardKey.arrowDown): () =>
                        _step(1),
                    const w.SingleActivator(LogicalKeyboardKey.arrowUp): () =>
                        _step(-1),
                  },
            child: w.FocusableActionDetector(
              enabled: !off,
              onShowFocusHighlight: (on) => setState(() => _focused = on),
              child: w.Container(
                clipBehavior: w.Clip.antiAlias,
                decoration: w.BoxDecoration(
                  color: off
                      ? colors.backgroundDisabled
                      : colors.backgroundSurface,
                  borderRadius: w.BorderRadius.circular(theme.radius.md),
                ),
                foregroundDecoration: w.BoxDecoration(
                  borderRadius: w.BorderRadius.circular(theme.radius.md),
                  border: w.Border.all(
                    color: _focused ? colors.borderFocus : colors.borderDefault,
                    width: _focused
                        ? theme.focus.width
                        : theme.border.widthThin,
                  ),
                ),
                child: wheel,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
