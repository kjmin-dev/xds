import 'package:flutter/widgets.dart';

import 'calendars.dart';
import 'defaults.dart';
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

/// Composes [DatePicker] and [TimePicker] to pick an ISO `YYYY-MM-DDTHH:MM` value.
class DateTimePicker extends StatefulWidget {
  const DateTimePicker({
    super.key,
    required this.label,
    this.value,
    this.defaultValue = '',
    this.min,
    this.max,
    this.step = 30,
    this.use24Hour = false,
    this.placeholder,
    this.description,
    this.error,
    this.disabled = false,
    this.size,
    this.onValueChanged,
  });

  final String label;
  final String? value;
  final String defaultValue;
  final String? min;
  final String? max;
  final int step;
  final bool use24Hour;
  final String? placeholder;
  final String? description;
  final String? error;
  final bool disabled;
  final DateTimePickerSize? size;
  final ValueChanged<String>? onValueChanged;

  @override
  State<DateTimePicker> createState() => _DateTimePickerState();
}

class _DateTimePickerState extends State<DateTimePicker> {
  late String _uncontrolled = widget.defaultValue;

  String get _current => widget.value ?? _uncontrolled;

  void _update(String nextDate, String nextTime) {
    final next = nextDate.isNotEmpty
        ? '${nextDate}T${nextTime.isEmpty ? '00:00' : nextTime}'
        : '';
    if (widget.value == null) {
      setState(() => _uncontrolled = next);
    }
    widget.onValueChanged?.call(next);
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final resolvedSize =
        widget.size ??
        Defaults.of(context).dateTimePicker.size ??
        DateTimePickerSize.md;
    final parts = _current.split('T');
    final datePart = parts.isNotEmpty ? parts[0] : '';
    final timePart = parts.length > 1 && parts[1].length >= 5
        ? parts[1].substring(0, 5)
        : '';
    final minParts = widget.min?.split('T');
    final maxParts = widget.max?.split('T');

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
              child: DatePicker(
                label: '${widget.label} date',
                value: _parseIsoDate(datePart),
                min: minParts != null && minParts.isNotEmpty
                    ? _parseIsoDate(minParts[0])
                    : null,
                max: maxParts != null && maxParts.isNotEmpty
                    ? _parseIsoDate(maxParts[0])
                    : null,
                placeholder:
                    widget.placeholder ??
                    (resolvedSize == DateTimePickerSize.sm
                        ? 'Date'
                        : 'Select date'),
                disabled: widget.disabled,
                onChanged: (nextDate) => _update(
                  _formatIsoDate(nextDate),
                  timePart.isEmpty ? '09:00' : timePart,
                ),
              ),
            ),
            Expanded(
              flex: 10,
              child: TimePicker(
                label: '${widget.label} time',
                value: timePart.isEmpty ? null : timePart,
                min:
                    minParts != null &&
                        minParts.length > 1 &&
                        minParts[1].length >= 5
                    ? minParts[1].substring(0, 5)
                    : null,
                max:
                    maxParts != null &&
                        maxParts.length > 1 &&
                        maxParts[1].length >= 5
                    ? maxParts[1].substring(0, 5)
                    : null,
                step: widget.step,
                disabled: widget.disabled,
                onChanged: (nextTime) => _update(
                  datePart.isEmpty ? '2026-01-01' : datePart,
                  nextTime,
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
