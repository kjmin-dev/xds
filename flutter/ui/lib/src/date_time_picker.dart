import 'package:flutter/widgets.dart';

import 'calendars.dart';
import 'clear_control.dart';
import 'labels.dart';
import 'menus.dart';
import 'theme.dart';

enum DateTimePickerSize { sm, md }

DateTime? _parseIsoDate(String raw) {
  if (raw.length != 10) return null;
  final parts = raw.split('-');
  if (parts.length != 3) return null;
  final year = int.tryParse(parts[0]);
  final month = int.tryParse(parts[1]);
  final day = int.tryParse(parts[2]);
  if (year == null || month == null || day == null) return null;
  return DateTime.utc(year, month, day);
}

String _formatIsoDate(DateTime date) =>
    '${date.year.toString().padLeft(4, '0')}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';

/// The time of [bound], an ISO `YYYY-MM-DDTHH:MM`, where it falls on [date]. The other days are
/// wholly on one side of it, so it says nothing about their times.
String? _timeOn(String date, String? bound) {
  final parts = bound?.split('T');
  if (parts == null || parts.length < 2 || parts[1].length < 5) return null;
  return parts[0] == date ? parts[1].substring(0, 5) : null;
}

/// [bound] as `YYYY-MM-DDTHH:MM`, at [time] where it is a date alone.
String _whole(String bound, String time) => bound.length >= 16
    ? bound.substring(0, 16)
    : '${bound.split('T').first}T$time';

/// Composes [DatePicker] and [TimePicker] to pick an ISO `YYYY-MM-DDTHH:MM` value.
class DateTimePicker extends StatefulWidget {
  const DateTimePicker({
    super.key,
    required this.label,
    this.value,
    this.defaultValue = '',
    this.min,
    this.max,
    this.isDateUnavailable,
    this.step = 30,
    this.use24Hour = false,
    this.placeholder,
    this.description,
    this.error,
    this.disabled = false,
    this.clearable = false,
    this.size,
    this.onValueChanged,
    this.onClear,
  });

  final String label;
  final String? value;
  final String defaultValue;

  /// The first and the last date and time that may be picked, as `YYYY-MM-DDTHH:MM`. Their times
  /// limit those of their own days alone. What is picked outside of them moves to the nearest.
  final String? min;
  final String? max;

  /// Whether a day cannot be chosen, though it is between [min] and [max], as in [DatePicker]. A
  /// time chosen first is then of the first day from today on that can be.
  final bool Function(DateTime day)? isDateUnavailable;

  /// Minutes from one time offered to the next.
  final int step;

  /// Shows the times on a 24-hour clock, and on the locale's own clock otherwise. The value is on
  /// 24 hours either way.
  final bool use24Hour;
  final String? placeholder;
  final String? description;
  final String? error;
  final bool disabled;

  /// Shows a control in the field of the day that takes the day and the time away, while there is
  /// a day. It calls [onClear]; a [value] that the app keeps is what the app then gives.
  final bool clearable;
  final DateTimePickerSize? size;
  final ValueChanged<String>? onValueChanged;

  /// Called when the person takes the day and the time away with the control of [clearable].
  final VoidCallback? onClear;

  @override
  State<DateTimePicker> createState() => _DateTimePickerState();
}

class _DateTimePickerState extends State<DateTimePicker> {
  late String _uncontrolled = widget.defaultValue;

  String get _current => widget.value ?? _uncontrolled;

  void _update(String nextDate, String nextTime) {
    var next = '${nextDate}T$nextTime';
    // Dates and times written this way are in the order of their text.
    if (widget.min case final min?
        when next.compareTo(_whole(min, '00:00')) < 0) {
      next = _whole(min, '00:00');
    }
    if (widget.max case final max?
        when next.compareTo(_whole(max, '23:59')) > 0) {
      next = _whole(max, '23:59');
    }
    if (widget.value == null) {
      setState(() => _uncontrolled = next);
    }
    widget.onValueChanged?.call(next);
  }

  /// The day that a time chosen first is of: today, which [first] and [last] then hold, or the
  /// first after it that can be chosen. Null where there is none within a year, or up to [last].
  DateTime? _firstDay(DateTime? first, DateTime? last) {
    final now = DateTime.now();
    final today = DateTime.utc(now.year, now.month, now.day);
    bool canChoose(DateTime day) =>
        !(widget.isDateUnavailable?.call(day) ?? false);
    var day = today;
    if (first != null && day.isBefore(first)) day = first;
    if (last != null && day.isAfter(last)) day = last;
    if (canChoose(day)) return today;
    for (var count = 0; count < 366; count++) {
      day = day.add(const Duration(days: 1));
      if (last != null && day.isAfter(last)) return null;
      if (canChoose(day)) return day;
    }
    return null;
  }

  void _clear() {
    // Also while the app keeps the value: one that clears it to null leaves it to the picker,
    // which may still hold what was chosen before the app gave any.
    setState(() => _uncontrolled = '');
    widget.onClear?.call();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final parts = _current.split('T');
    final datePart = parts.isNotEmpty ? parts[0] : '';
    final timePart = parts.length > 1 && parts[1].length >= 5
        ? parts[1].substring(0, 5)
        : '';
    final firstDate = _parseIsoDate(widget.min?.split('T').first ?? '');
    final lastDate = _parseIsoDate(widget.max?.split('T').first ?? '');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: theme.space.s1,
      children: [
        Text(
          widget.label,
          style: theme.text(theme.typography.label, c.textPrimary),
        ),
        Row(
          spacing: theme.space.s2,
          children: [
            Expanded(
              flex: 13,
              child: ClearOverIcon(
                child: DatePicker(
                  label: labels.dateField.replaceAll('{name}', widget.label),
                  value: _parseIsoDate(datePart),
                  min: firstDate,
                  max: lastDate,
                  isDateUnavailable: widget.isDateUnavailable,
                  placeholder: widget.placeholder ?? labels.choose,
                  disabled: widget.disabled,
                  clearable: widget.clearable,
                  onClear: _clear,
                  onChanged: (nextDate) => _update(
                    _formatIsoDate(nextDate),
                    timePart.isEmpty ? '09:00' : timePart,
                  ),
                ),
              ),
            ),
            Expanded(
              flex: 10,
              child: Clock24(
                on: widget.use24Hour,
                child: TimePicker(
                  label: labels.timeField.replaceAll('{name}', widget.label),
                  value: timePart.isEmpty ? null : timePart,
                  min: _timeOn(datePart, widget.min),
                  max: _timeOn(datePart, widget.max),
                  step: widget.step,
                  disabled: widget.disabled,
                  onChanged: (nextTime) {
                    if (datePart.isNotEmpty) return _update(datePart, nextTime);
                    final day = _firstDay(firstDate, lastDate);
                    if (day != null) _update(_formatIsoDate(day), nextTime);
                  },
                ),
              ),
            ),
          ],
        ),
        if (widget.description != null && widget.error == null)
          Text(
            widget.description!,
            style: theme.text(theme.typography.detail, c.textSecondary),
          ),
        if (widget.error != null)
          Text(
            widget.error!,
            style: theme.text(theme.typography.detail, c.statusDanger),
          ),
      ],
    );
  }
}
