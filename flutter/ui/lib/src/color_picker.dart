import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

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
  late final controller = TextEditingController(text: own.hex());
  final field = FocusNode();
  PickerHsv get current {
    final hex = widget.value == null
        ? own.hex()
        : normalizedHex(widget.value) ?? '#000000';
    return own.hex() == hex ? own : PickerHsv.from(hex);
  }

  @override
  void initState() {
    super.initState();
    field.addListener(_blur);
  }

  void _blur() {
    if (!field.hasFocus) finish();
  }

  void finish() {
    final next = normalizedHex(controller.text);
    if (next != null && next != current.hex()) {
      update(PickerHsv.from(next), true);
    }
    controller.text = current.hex();
  }

  void update(PickerHsv next, bool end) {
    if (widget.disabled) return;
    final before = current.hex(), hex = next.hex();
    setState(() => own = next);
    if (hex != before) widget.onChanged?.call(hex);
    if (end) widget.onCommit?.call(hex);
    if (!field.hasFocus) controller.text = hex;
  }

  @override
  void didUpdateWidget(ColorPicker old) {
    super.didUpdateWidget(old);
    if (widget.disabled) open = false;
    if (old.value != widget.value && !field.hasFocus) {
      controller.text = current.hex();
    }
  }

  @override
  void dispose() {
    field.removeListener(_blur);
    field.dispose();
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = AcmeTheme.of(context), c = t.colors, labels = Labels.of(context);
    final model = current, hex = model.hex();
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
                      controller.text = hex;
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
          child: Column(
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
                        onPressed: () => update(PickerHsv.from(swatch), true),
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
              Container(
                padding: EdgeInsets.all(t.space.s2),
                decoration: BoxDecoration(
                  border: Border.all(
                    color: c.colorPickerBorder,
                    width: t.border.widthThin,
                  ),
                  borderRadius: BorderRadius.circular(t.radius.sm),
                ),
                child: Semantics(
                  label: labels.hexColor,
                  child: EditableText(
                    controller: controller,
                    focusNode: field,
                    style: t
                        .text(t.typography.body, c.colorPickerText)
                        .copyWith(
                          fontFamily: t.font.familyMono.firstOrNull,
                          fontFamilyFallback: t.font.familyMono
                              .skip(1)
                              .toList(),
                        ),
                    cursorColor: c.colorPickerFocus,
                    backgroundCursorColor: c.colorPickerSurface,
                    textInputAction: TextInputAction.done,
                    onSubmitted: (_) {
                      finish();
                      field.unfocus();
                    },
                  ),
                ),
              ),
            ],
          ),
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
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTapUp: (e) {
                focus.requestFocus();
                at(e.localPosition, true);
              },
              onPanStart: (e) {
                focus.requestFocus();
                at(e.localPosition, false);
              },
              onPanUpdate: (e) => at(e.localPosition, false),
              onPanEnd: (_) {
                if (last case final next?) widget.onChange(next, true);
                last = null;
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
                      child: Container(
                        width: t.space.s4,
                        height: t.space.s4,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: _color(widget.hue ? PickerHsv(m.h, 1, 1) : m),
                          border: Border.all(
                            color: t.colors.colorPickerBorder,
                            width: t.border.widthThick,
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
