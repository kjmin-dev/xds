import 'package:flutter/widgets.dart' as w;
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';

import 'button.dart';
import 'fields.dart';
import 'labels.dart';
import 'tokens/tokens.g.dart';

class NumberField extends w.StatefulWidget {
  const NumberField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.onCommit,
    this.min,
    this.max,
    this.step = 1,
    this.locale = 'en-US',
    this.description,
    this.error,
    this.disabled = false,
    this.incrementLabel,
    this.decrementLabel,
  }) : assert(step > 0 && step < double.infinity),
       assert(min == null || max == null || min <= max);
  final String label, locale;
  final double? value, min, max;
  final double step;
  final w.ValueChanged<double?> onChanged;
  final w.ValueChanged<double?>? onCommit;
  final String? description, error, incrementLabel, decrementLabel;
  final bool disabled;
  @override
  w.State<NumberField> createState() => _NumberFieldState();
}

class _NumberFieldState extends w.State<NumberField> {
  late NumberFormat _formatter = _buildFormatter(widget.locale);
  late String draft = format(widget.value);
  double? source;
  double? committed;

  static NumberFormat _buildFormatter(String locale) =>
      NumberFormat.decimalPattern(locale.replaceAll('-', '_'))
        ..maximumFractionDigits = 15
        ..turnOffGrouping();

  String format(double? value) => value == null ? '' : _formatter.format(value);

  static final _space = RegExp('[ \u00A0\u202F]');

  /// The digits of the whole part, or null where a separator does not stand between thousands.
  ///
  /// The key of a phone's number pad is the decimal separator of the phone's region, not of the
  /// field's locale, so to drop the comma of "1,5" would make fifteen of one and a half.
  static String? _ungroup(String whole, String separator) {
    if (separator.isEmpty) return whole;
    final groups = whole.split(_space.hasMatch(separator) ? _space : separator);
    if (groups.length == 1) return whole;
    // India groups by two above the thousands.
    final between = groups.sublist(1, groups.length - 1);
    final grouped =
        groups.first.isNotEmpty &&
        groups.first.length <= 3 &&
        groups.last.length == 3 &&
        between.every((group) => group.length == 2 || group.length == 3);
    return grouped ? groups.join() : null;
  }

  double? parse(String text) {
    final symbols = _formatter.symbols;
    var normalized = text.trim().replaceAll(symbols.MINUS_SIGN, '-');
    for (var digit = 0; digit < 10; digit++) {
      normalized = normalized.replaceAll(
        String.fromCharCode(symbols.ZERO_DIGIT.runes.first + digit),
        '$digit',
      );
    }
    final sign = normalized.startsWith(RegExp('[+-]')) ? normalized[0] : '';
    final parts = normalized.substring(sign.length).split(symbols.DECIMAL_SEP);
    final whole = _ungroup(parts.first, symbols.GROUP_SEP);
    if (whole == null) return null;
    normalized = sign + [whole, ...parts.skip(1)].join('.');
    if (!RegExp(r'^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$')
        .hasMatch(normalized)) {
      return null;
    }
    final value = double.tryParse(normalized);
    if (value == null || !value.isFinite) return null;
    return value == 0 ? 0.0 : value;
  }

  @override
  void initState() {
    super.initState();
    source = widget.value;
    committed = widget.value;
  }

  @override
  void didUpdateWidget(NumberField old) {
    super.didUpdateWidget(old);
    if (widget.locale != old.locale) {
      _formatter = _buildFormatter(widget.locale);
    }
    if (widget.value != source) {
      source = widget.value;
      committed = widget.value;
      draft = format(widget.value);
    } else if (widget.locale != old.locale) {
      draft = format(widget.value);
    }
  }

  void reconcileOwner() {
    w.WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && source != widget.value) {
        setState(() {
          source = widget.value;
          committed = widget.value;
          draft = format(widget.value);
        });
      }
    });
  }

  void notifyCommit(double? next) {
    if (next != committed) {
      committed = next;
      widget.onCommit?.call(next);
    }
  }

  void commit() {
    final value = draft.trim().isEmpty ? null : parse(draft) ?? widget.value;
    final next = value
        ?.clamp(
          widget.min ?? double.negativeInfinity,
          widget.max ?? double.infinity,
        )
        .toDouble();
    setState(() {
      source = next;
      draft = format(next);
    });
    if (next != widget.value) widget.onChanged(next);
    reconcileOwner();
    notifyCommit(next);
  }

  void move(int direction) {
    final raw = widget.value == null
        ? 0.0
        : widget.value! + direction * widget.step;
    final next = double.parse(raw.toStringAsPrecision(15))
        .clamp(
          widget.min ?? double.negativeInfinity,
          widget.max ?? double.infinity,
        )
        .toDouble();
    setState(() {
      source = next;
      draft = format(next);
    });
    if (next != widget.value) widget.onChanged(next);
    reconcileOwner();
    notifyCommit(next);
  }

  @override
  w.Widget build(w.BuildContext context) {
    final labels = Labels.of(context);
    return FieldFrame(
      label: widget.label,
      description: widget.description,
      error: widget.error,
      child: FieldInput(
        label: widget.label,
        value: draft,
        rows: 1,
        disabled: widget.disabled,
        description: widget.description,
        error: widget.error,
        keyboardType: const TextInputType.numberWithOptions(
          signed: true,
          decimal: true,
        ),
        autocorrect: false,
        onChanged: (text) {
          final next = text.trim().isEmpty ? null : parse(text);
          setState(() {
            draft = text;
            if (text.trim().isEmpty || next != null) source = next;
          });
          if ((text.trim().isEmpty || next != null) && next != widget.value) {
            widget.onChanged(next);
          }
          reconcileOwner();
        },
        onFocusChanged: (focused) {
          if (!focused) commit();
        },
        onSubmit: (_) => commit(),
        leading: IconButton(
          icon: IconName.minus,
          label: widget.decrementLabel ?? labels.decrement,
          variant: ButtonVariant.ghost,
          size: ControlSize.md,
          disabled:
              widget.disabled ||
              (widget.value != null &&
                  widget.min != null &&
                  widget.value! <= widget.min!),
          onPressed: () => move(-1),
        ),
        trailing: IconButton(
          icon: IconName.plus,
          label: widget.incrementLabel ?? labels.increment,
          variant: ButtonVariant.ghost,
          size: ControlSize.md,
          disabled:
              widget.disabled ||
              (widget.value != null &&
                  widget.max != null &&
                  widget.value! >= widget.max!),
          onPressed: () => move(1),
        ),
      ),
    );
  }
}
