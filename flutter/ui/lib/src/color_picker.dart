import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'fields.dart' show FieldInput;
import 'labels.dart';
import 'popover.dart';
import 'pressable.dart';
import 'srgb.dart';
import 'theme.dart';

Color _color(PickerHsv hsv) =>
    Color(0xff000000 | int.parse(hsv.hex().substring(1), radix: 16));

class ColorPicker extends StatefulWidget {
  const ColorPicker({
    super.key,
    required this.label,
    this.value,
    this.swatches = const [],
    this.description,
    this.error,
    this.disabled = false,
    this.onChanged,
    this.onCommit,
  });
  final String label;
  final String? value, description, error;
  final List<String> swatches;
  final bool disabled;
  final ValueChanged<String>? onChanged, onCommit;
  @override
  State<ColorPicker> createState() => _ColorPickerState();
}

class _ColorPickerState extends State<ColorPicker> {
  bool open = false;
  late PickerHsv own = PickerHsv.from(widget.value ?? '');

  /// What has been typed in the hex field, with the color the field showed before it. It counts
  /// only while that is still the picker's color: a color chosen elsewhere since is the newer
  /// choice. The field listens to it rather than taking it from this widget, because a sheet is
  /// drawn a frame after the widget that opens it, and the text of that frame would be put back
  /// over what is being typed.
  final draft = ValueNotifier<({String text, String from})?>(null);

  /// The color reported last since this was built. An owner that keeps the color gives it back
  /// only in its next build, and until then the same color again would pass for a change.
  String? reported;
  PickerHsv get current {
    final hex = widget.value == null
        ? own.hex()
        : normalizedHex(widget.value) ?? '#000000';
    return own.hex() == hex ? own : PickerHsv.from(hex);
  }

  /// Ends the typing in the hex field: what was typed becomes the color when it is one, and the
  /// field shows the picker's color again either way.
  void finish() {
    final typed = draft.value;
    draft.value = null;
    if (typed == null || typed.from != current.hex()) return;
    final next = normalizedHex(typed.text);
    if (next != null && next != typed.from) update(PickerHsv.from(next), true);
  }

  void update(PickerHsv next, bool end) {
    if (widget.disabled) return;
    final before = reported ?? current.hex(), hex = next.hex();
    draft.value = null;
    setState(() => own = next);
    reported = hex;
    if (hex != before) widget.onChanged?.call(hex);
    if (end) widget.onCommit?.call(hex);
  }

  @override
  void didUpdateWidget(ColorPicker old) {
    super.didUpdateWidget(old);
    if (widget.disabled) open = false;
  }

  @override
  void dispose() {
    draft.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = AcmeTheme.of(context), c = t.colors, labels = Labels.of(context);
    final model = current, hex = model.hex();
    reported = null;
    Widget sample(String hex) => Container(
      width: t.sizes.iconLg,
      height: t.sizes.iconLg,
      decoration: BoxDecoration(
        color: _color(PickerHsv.from(hex)),
        border: Border.all(
          color: c.colorPickerBorder,
          width: t.border.widthThin,
        ),
        borderRadius: BorderRadius.circular(t.radius.sm),
      ),
    );
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          widget.label,
          style: t.text(t.typography.label, c.colorPickerText),
        ),
        Popover(
          title: widget.label,
          open: open,
          onOpenChanged: (next) {
            if (!next) finish();
            setState(() => open = next);
          },
          trigger: (show) => Semantics(
            button: true,
            label: widget.label,
            value: hex,
            child: Pressable(
              onPressed: widget.disabled
                  ? null
                  : () {
                      // A press on it closes an open popover, which commits what was typed.
                      if (!open) draft.value = null;
                      show();
                    },
              builder: (_, _) => ConstrainedBox(
                constraints: BoxConstraints(minHeight: t.sizes.targetMin),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  spacing: t.space.s2,
                  children: [
                    sample(hex),
                    Text(
                      hex,
                      style: t.text(t.typography.body, c.colorPickerText),
                    ),
                  ],
                ),
              ),
            ),
          ),
          child: open
              ? Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: t.space.s3,
                  children: [
                    _ColorArea(
                      model: model,
                      label: labels.colorArea,
                      onChange: update,
                    ),
                    _ColorArea(
                      model: model,
                      label: labels.hue,
                      hue: true,
                      onChange: update,
                    ),
                    Wrap(
                      children: [
                        for (final swatch
                            in widget.swatches
                                .map(normalizedHex)
                                .whereType<String>()
                                .toSet())
                          Semantics(
                            button: true,
                            label: swatch,
                            selected: swatch == hex,
                            child: Pressable(
                              onPressed: () =>
                                  update(PickerHsv.from(swatch), true),
                              builder: (_, _) => SizedBox(
                                width: t.sizes.targetMin,
                                height: t.sizes.targetMin,
                                child: Center(child: sample(swatch)),
                              ),
                            ),
                          ),
                      ],
                    ),
                    Text(
                      labels.hexColor,
                      style: t.text(t.typography.label, c.colorPickerText),
                    ),
                    ValueListenableBuilder(
                      valueListenable: draft,
                      builder: (context, typed, _) => FieldInput(
                        label: labels.hexColor,
                        value: typed != null && typed.from == hex
                            ? typed.text
                            : hex,
                        rows: 1,
                        disabled: false,
                        // A color's digits are not words to correct or to complete.
                        autocorrect: false,
                        style: t
                            .text(t.typography.body, c.colorPickerText)
                            .copyWith(
                              fontFamily: t.font.familyMono.firstOrNull,
                              fontFamilyFallback: t.font.familyMono
                                  .skip(1)
                                  .toList(),
                            ),
                        cursorColor: c.colorPickerFocus,
                        box: (input) => Container(
                          padding: EdgeInsets.all(t.space.s2),
                          decoration: BoxDecoration(
                            border: Border.all(
                              color: c.colorPickerBorder,
                              width: t.border.widthThin,
                            ),
                            borderRadius: BorderRadius.circular(t.radius.sm),
                          ),
                          child: input,
                        ),
                        onChanged: (text) =>
                            draft.value = (text: text, from: hex),
                        onSubmit: (_) => finish(),
                        onFocusChanged: (focused) {
                          if (!focused) finish();
                        },
                      ),
                    ),
                  ],
                )
              : null,
        ),
        if ((widget.error ?? widget.description) case final note?)
          Text(
            note,
            style: t.text(
              t.typography.detail,
              widget.error == null ? c.colorPickerText : c.colorPickerError,
            ),
          ),
      ],
    );
  }
}

/// Follows the first pointer that goes down on a color control, from where it goes down, and
/// takes it at once. A drag that waited to be told from a tap would lose every pointer that
/// moves up or down to the sheet around the control or to the list that scrolls it, which make
/// up their minds sooner.
class _ColorDragRecognizer extends OneSequenceGestureRecognizer {
  _ColorDragRecognizer({super.debugOwner})
    : super(allowedButtonsFilter: _primary);

  static bool _primary(int buttons) => buttons == kPrimaryButton;

  ValueChanged<Offset>? onDown, onMove;
  VoidCallback? onEnd;
  int? _pointer;
  Offset _down = Offset.zero;
  bool _following = false;

  @override
  bool isPointerAllowed(PointerDownEvent event) =>
      _pointer == null && super.isPointerAllowed(event);

  @override
  void addAllowedPointer(PointerDownEvent event) {
    super.addAllowedPointer(event);
    _pointer = event.pointer;
    _down = event.localPosition;
    resolve(GestureDisposition.accepted);
  }

  @override
  void acceptGesture(int pointer) {
    if (pointer != _pointer) return;
    _following = true;
    onDown?.call(_down);
  }

  @override
  void rejectGesture(int pointer) {
    if (pointer != _pointer) return;
    _pointer = null;
    stopTrackingPointer(pointer);
  }

  @override
  void handleEvent(PointerEvent event) {
    if (event.pointer != _pointer || !_following) return;
    if (event is PointerMoveEvent) {
      onMove?.call(event.localPosition);
    } else if (event is PointerUpEvent || event is PointerCancelEvent) {
      _pointer = null;
      _following = false;
      stopTrackingPointer(event.pointer);
      onEnd?.call();
    }
  }

  @override
  void didStopTrackingLastPointer(int pointer) {}

  @override
  String get debugDescription => 'color drag';
}

class _ColorArea extends StatefulWidget {
  const _ColorArea({
    required this.model,
    required this.label,
    required this.onChange,
    this.hue = false,
  });
  final PickerHsv model;
  final String label;
  final bool hue;
  final void Function(PickerHsv, bool) onChange;
  @override
  State<_ColorArea> createState() => _ColorAreaState();
}

class _ColorAreaState extends State<_ColorArea> {
  final focus = FocusNode();
  PickerHsv? last;
  @override
  void dispose() {
    focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final m = widget.model,
        t = AcmeTheme.of(context),
        rtl = Directionality.of(context) == TextDirection.rtl;
    final height = widget.hue ? t.sizes.targetMin : t.space.s12 * 3;
    PickerHsv adjusted(double x, double y) => widget.hue
        ? PickerHsv((m.h + x + y).clamp(0, 360), m.s, m.v)
        : PickerHsv(
            m.h,
            (m.s + x / 100).clamp(0, 1),
            (m.v + y / 100).clamp(0, 1),
          );
    void adjust(double x, double y) => widget.onChange(adjusted(x, y), true);

    return LayoutBuilder(
      builder: (context, box) {
        final width = box.maxWidth;
        final x = widget.hue ? m.h / 360 : m.s;
        void at(Offset pos, bool end) {
          final physical = (pos.dx / width).clamp(0.0, 1.0),
              logical = rtl ? 1 - physical : physical;
          final next = widget.hue
              ? PickerHsv(logical * 360, m.s, m.v)
              : PickerHsv(m.h, logical, 1 - (pos.dy / height).clamp(0, 1));
          last = next;
          widget.onChange(next, end);
        }

        void down(Offset position) {
          focus.requestFocus();
          at(position, false);
        }

        // The color is committed where the pointer was last, and once: also for a pointer the
        // system took away, which has changed the color like any other.
        void end() {
          if (last case final next?) widget.onChange(next, true);
          last = null;
        }

        return Semantics(
          label: widget.label,
          value: m.hex(),
          increasedValue: adjusted(1, 0).hex(),
          decreasedValue: adjusted(-1, 0).hex(),
          onIncrease: () => adjust(1, 0),
          onDecrease: () => adjust(-1, 0),
          child: Focus(
            focusNode: focus,
            onKeyEvent: (_, event) {
              if (event is KeyUpEvent ||
                  HardwareKeyboard.instance.isControlPressed ||
                  HardwareKeyboard.instance.isMetaPressed ||
                  HardwareKeyboard.instance.isAltPressed) {
                return KeyEventResult.ignored;
              }
              final step = HardwareKeyboard.instance.isShiftPressed
                  ? 10.0
                  : 1.0;
              if (event.logicalKey == LogicalKeyboardKey.arrowRight) {
                adjust(rtl ? -step : step, 0);
              } else if (event.logicalKey == LogicalKeyboardKey.arrowLeft) {
                adjust(rtl ? step : -step, 0);
              } else if (event.logicalKey == LogicalKeyboardKey.arrowUp) {
                adjust(0, step);
              } else if (event.logicalKey == LogicalKeyboardKey.arrowDown) {
                adjust(0, -step);
              } else {
                return KeyEventResult.ignored;
              }
              return KeyEventResult.handled;
            },
            child: RawGestureDetector(
              behavior: HitTestBehavior.opaque,
              // The node around this one has the name, the value and the steps. A tap or a
              // scroll from a screen reader has no place in the control to give a color for.
              excludeFromSemantics: true,
              gestures: {
                _ColorDragRecognizer:
                    GestureRecognizerFactoryWithHandlers<_ColorDragRecognizer>(
                      () => _ColorDragRecognizer(debugOwner: this),
                      (recognizer) => recognizer
                        ..onDown = down
                        ..onMove = ((position) => at(position, false))
                        ..onEnd = end,
                    ),
              },
              child: SizedBox(
                height: height,
                width: width,
                child: Stack(
                  clipBehavior: Clip.hardEdge,
                  children: [
                    Positioned.fill(
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: AlignmentDirectional.centerStart,
                            end: AlignmentDirectional.centerEnd,
                            colors: widget.hue
                                ? [
                                    for (var i = 0; i <= 6; i++)
                                      _color(PickerHsv(i * 60, 1, 1)),
                                  ]
                                : [
                                    const Color(0xffffffff),
                                    _color(PickerHsv(m.h, 1, 1)),
                                  ],
                          ),
                        ),
                      ),
                    ),
                    if (!widget.hue)
                      const Positioned.fill(
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [Color(0x00000000), Color(0xff000000)],
                            ),
                          ),
                        ),
                      ),
                    Positioned(
                      left: (rtl ? 1 - x : x) * width - t.space.s2,
                      top: (widget.hue ? 0.5 : 1 - m.v) * height - t.space.s2,
                      // A light line inside a dark one, as on the web: whatever the color
                      // under the thumb, one of the two shows against it.
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: t.colors.colorPickerThumbDark,
                            width: t.border.widthThin,
                            strokeAlign: BorderSide.strokeAlignOutside,
                          ),
                        ),
                        child: Container(
                          width: t.space.s4,
                          height: t.space.s4,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: _color(
                              widget.hue ? PickerHsv(m.h, 1, 1) : m,
                            ),
                            border: Border.all(
                              color: t.colors.colorPickerThumbLight,
                              width: t.border.widthThin,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
