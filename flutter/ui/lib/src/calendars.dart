import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide Icon;
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart' hide TextDirection;

import 'button.dart';
import 'icon.dart';
import 'labels.dart';
import 'menus.dart';
import 'modals.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Dates are civil days. UTC midnights keep the number of nights independent of DST.
DateTime _day(DateTime date) => DateTime.utc(date.year, date.month, date.day);
int _month(DateTime d) => d.year * 12 + d.month - 1;
DateTime _first(int month) => DateTime.utc(month ~/ 12, month % 12 + 1);
int _clampMonth(int month, int min, int max) =>
    min > max ? month.clamp(0, 119999) : month.clamp(min, max);
DateTime _addMonths(DateTime day, int delta) {
  final target = (_month(day) + delta).clamp(0, 119999);
  final year = target ~/ 12;
  final month = target % 12 + 1;
  final lastDay = DateTime.utc(year, month + 1, 0).day;
  return DateTime.utc(year, month, math.min(day.day, lastDay));
}

DateTime _clampDay(DateTime day, DateTime? min, DateTime? max) {
  var result = _day(day);
  if (min case final lo?) {
    final loDay = _day(lo);
    if (result.isBefore(loDay)) result = loDay;
  }
  if (max case final hi?) {
    final hiDay = _day(hi);
    if (result.isAfter(hiDay)) result = hiDay;
  }
  return result;
}

/// Where the keys go from [from]: to [target], or on to the next day that way that can be chosen,
/// or else back to the last one before it. Null where there is none.
DateTime? _reach(
  DateTime from,
  DateTime target,
  DateTime? min,
  DateTime? max,
  bool Function(DateTime day) allowed,
) {
  final step = Duration(days: target.isBefore(from) ? -1 : 1);
  var day = target;
  // A year of days that cannot be chosen is taken for the end of them.
  for (var count = 0; count < 366; count++) {
    if (_clampDay(day, min, max) != day) break;
    if (allowed(day)) return day;
    day = day.add(step);
  }
  for (day = target; day != from; day = day.subtract(step)) {
    if (allowed(day)) return day;
  }
  return null;
}

String _key(DateTime day) =>
    '${day.year.toString().padLeft(4, '0')}-${day.month.toString().padLeft(2, '0')}-${day.day.toString().padLeft(2, '0')}';

class DateRange {
  const DateRange({required this.start, required this.end});
  final DateTime start, end;
  @override
  bool operator ==(Object other) =>
      other is DateRange &&
      _day(start) == _day(other.start) &&
      _day(end) == _day(other.end);
  @override
  int get hashCode => Object.hash(_day(start), _day(end));
}

class _DateNames {
  _DateNames(this.locale);
  final String locale;
  static final Map<String, _DateNames> _cache = {};
  static bool _initialized = false;
  static _DateNames of(BuildContext context) {
    if (!_initialized) {
      // The local-data implementation installs the tables synchronously, including in standalone hosts.
      unawaited(initializeDateFormatting());
      _initialized = true;
    }
    final locale = Localizations.maybeLocaleOf(context);
    final candidates = <String>[
      if (locale != null) ...[
        Intl.canonicalizedLocale(locale.toString()),
        Intl.canonicalizedLocale(locale.languageCode),
      ],
      if (Intl.defaultLocale case final fallback?)
        Intl.canonicalizedLocale(fallback),
      'en_US',
    ];
    final name = candidates.firstWhere(
      DateFormat.localeExists,
      orElse: () => 'en_US',
    );
    return _cache.putIfAbsent(name, () => _DateNames(name));
  }

  late final medium = DateFormat.yMMMd(locale);
  late final time = DateFormat.jm(locale);
  late final time24 = DateFormat.Hm(locale);
  late final full = DateFormat.yMMMMEEEEd(locale);
  late final month = DateFormat.yMMMM(locale);
  late final number = DateFormat.d(locale);
  late final firstWeekday = medium.dateSymbols.FIRSTDAYOFWEEK + 1;
  late final initials = List.generate(
    7,
    (i) => medium.dateSymbols.NARROWWEEKDAYS[(firstWeekday + i) % 7],
  );
}

/// A time of day, [minutes] after midnight, as a TimePicker shows it: in hours and minutes on
/// the clock of the locale in effect ("9:30 AM", "09:30"), or on 24 hours under a [Clock24].
/// Formatted in UTC, so no time zone moves it.
String shortTime(BuildContext context, int minutes) {
  final names = _DateNames.of(context);
  final clock24 =
      context.dependOnInheritedWidgetOfExactType<Clock24>()?.on ?? false;
  return (clock24 ? names.time24 : names.time).format(
    DateTime.utc(2000, 1, 1, minutes ~/ 60, minutes % 60),
  );
}

/// Shows the times of the pickers under it on a 24-hour clock where [on], whatever clock the
/// locale has: how a DateTimePicker hands `use24Hour` to the TimePicker it is made of.
class Clock24 extends InheritedWidget {
  const Clock24({super.key, required this.on, required super.child});

  final bool on;

  @override
  bool updateShouldNotify(Clock24 oldWidget) => on != oldWidget.on;
}

class DatePicker extends StatefulWidget {
  const DatePicker({
    super.key,
    required this.label,
    this.value,
    required this.onChanged,
    this.min,
    this.max,
    this.isDateUnavailable,
    this.placeholder,
    this.description,
    this.error,
    this.disabled = false,
    this.clearable = false,
    this.onClear,
    this.previousLabel,
    this.nextLabel,
    this.defaultOpen = false,
  });
  final String label;

  /// Names the month buttons for a screen reader: the `previousMonth` and `nextMonth` of the
  /// closest [Labels] unless set.
  final String? previousLabel, nextLabel;
  final String? placeholder, description, error;
  final DateTime? value, min, max;

  /// Whether a day cannot be chosen, though it is between [min] and [max]: one that is booked, or
  /// a day of the weekend. It gets the days as [onChanged] does, is asked for each day shown, and
  /// the keys pass over such a day.
  final bool Function(DateTime day)? isDateUnavailable;
  final ValueChanged<DateTime> onChanged;
  final bool disabled, defaultOpen;

  /// Shows a control in the field that takes the day away, while there is one. It calls [onClear];
  /// the field shows what the app then gives it.
  final bool clearable;

  /// Called when the person takes the day away with the control of [clearable].
  final VoidCallback? onClear;
  @override
  State<DatePicker> createState() => _DatePickerState();
}

class _DatePickerState extends State<DatePicker> {
  // Read in build: the sheet's content is built in the route, away from the closest Labels.
  late BuiltInLabels _labels;
  String get _previousLabel => widget.previousLabel ?? _labels.previousMonth;
  String get _nextLabel => widget.nextLabel ?? _labels.nextMonth;
  late bool _open = widget.defaultOpen && !widget.disabled;
  int _opening() => _clampMonth(
    _month(widget.value ?? DateTime.now()),
    widget.min == null ? 0 : _month(widget.min!),
    widget.max == null ? 119999 : _month(widget.max!),
  );
  late int _shown = _opening();
  DateTime? _focusedDay;
  int _focusSeq = 0;

  @override
  void didUpdateWidget(DatePicker old) {
    super.didUpdateWidget(old);
    if (widget.disabled) _open = false;
  }

  bool _choosable(DateTime day) =>
      !(widget.isDateUnavailable?.call(day) ?? false);

  void _navigate(DateTime from, DateTime target) {
    final lo = widget.min == null ? null : _day(widget.min!);
    final hi = widget.max == null ? null : _day(widget.max!);
    if (lo != null && hi != null && lo.isAfter(hi)) return;
    final next = _reach(from, _clampDay(target, lo, hi), lo, hi, _choosable);
    if (next == null) return;
    setState(() {
      _shown = _month(next);
      _focusedDay = next;
      _focusSeq++;
    });
  }

  @override
  Widget build(BuildContext context) {
    _labels = Labels.of(context);
    final names = _DateNames.of(context), theme = AcmeTheme.of(context);
    final min = widget.min == null ? 0 : _month(widget.min!),
        max = widget.max == null ? 119999 : _month(widget.max!);
    final validBounds = min <= max;
    final shown = _clampMonth(_shown, min, max);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ChoiceField(
          label: widget.label,
          value: widget.value == null
              ? null
              : names.medium.format(widget.value!),
          placeholder: widget.placeholder,
          description: widget.description,
          error: widget.error,
          disabled: widget.disabled,
          onClear: widget.clearable && widget.value != null
              ? () => widget.onClear?.call()
              : null,
          open: _open,
          icon: IconName.calendar,
          onPressed: () => setState(() {
            _shown = _opening();
            _focusedDay = null;
            _open = true;
          }),
        ),
        BottomSheet(
          open: _open,
          title: widget.label,
          onClose: () => setState(() => _open = false),
          child: Center(
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: theme.sizes.calendarDay * 7,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    children: [
                      _MonthButton(
                        label: _previousLabel,
                        earlier: true,
                        onPressed: validBounds && shown > min
                            ? () => setState(() => _shown = shown - 1)
                            : null,
                      ),
                      Expanded(
                        child: Semantics(
                          header: true,
                          liveRegion: true,
                          child: Text(
                            names.month.format(_first(shown)),
                            textAlign: TextAlign.center,
                            style: theme.text(
                              theme.typography.bodyStrong,
                              theme.colors.datePickerHeading,
                            ),
                          ),
                        ),
                      ),
                      _MonthButton(
                        label: _nextLabel,
                        earlier: false,
                        onPressed: validBounds && shown < max
                            ? () => setState(() => _shown = shown + 1)
                            : null,
                      ),
                    ],
                  ),
                  _Weekdays(names: names),
                  _MonthGrid(
                    month: shown,
                    names: names,
                    min: widget.min,
                    max: widget.max,
                    start: widget.value,
                    end: widget.value,
                    allowed: _choosable,
                    focusedDay: _focusedDay,
                    focusSeq: _focusSeq,
                    onNavigate: _navigate,
                    choose: (date) {
                      setState(() => _open = false);
                      widget.onChanged(date);
                    },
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

class _MonthButton extends StatelessWidget {
  const _MonthButton({
    required this.label,
    required this.earlier,
    required this.onPressed,
  });
  final String label;
  final bool earlier;
  final VoidCallback? onPressed;
  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context),
        radius = BorderRadius.circular(theme.sizes.buttonRadius);
    return Semantics(
      label: label,
      button: true,
      enabled: onPressed != null,
      child: Pressable(
        onPressed: onPressed,
        alignment: AlignmentDirectional.center,
        radius: radius,
        builder: (pressed, hover) => Container(
          width: theme.sizes.controlSm,
          height: theme.sizes.controlSm,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: radius,
            color: pressed
                ? theme.colors.buttonGhostBackgroundPressed
                : hover
                ? theme.colors.buttonGhostBackgroundHover
                : null,
          ),
          child: Icon(
            earlier ? IconName.chevronLeft : IconName.chevronRight,
            size: IconSize.sm,
            directional: true,
            color: onPressed == null
                ? theme.colors.textDisabled
                : theme.colors.buttonGhostText,
          ),
        ),
      ),
    );
  }
}

class DateRangePicker extends StatefulWidget {
  const DateRangePicker({
    super.key,
    required this.label,
    this.value,
    required this.onChanged,
    this.min,
    this.max,
    this.isDateUnavailable,
    this.minLength = 0,
    this.maxLength,
    this.placeholder,
    this.description,
    this.error,
    this.disabled = false,
    this.clearable = false,
    this.onClear,
    this.startLabel,
    this.endLabel,
    this.doneLabel,
    this.previousLabel,
    this.nextLabel,
    this.defaultOpen = false,
  }) : assert(minLength >= 0),
       assert(maxLength == null || maxLength >= minLength);
  final String label;

  /// Name the ends of the range, the button that closes the sheet and the month buttons: the
  /// label of the same name in the closest [Labels] unless set (`previousMonth`, `nextMonth`).
  final String? startLabel, endLabel, doneLabel, previousLabel, nextLabel;
  final String? placeholder, description, error;
  final DateTime? min, max;

  /// Whether a day cannot be chosen, though it is between [min] and [max]: one that is booked, or
  /// a day of the weekend. It gets the days as [onChanged] does, and no
  /// range holds such a day: with a start chosen, the days after the next one cannot be its end.
  final bool Function(DateTime day)? isDateUnavailable;

  final DateRange? value;
  final ValueChanged<DateRange> onChanged;
  final int minLength;
  final int? maxLength;
  final bool disabled, defaultOpen;

  /// Shows a control in the field that takes the range away, while there is one. It calls [onClear];
  /// the field shows what the app then gives it.
  final bool clearable;

  /// Called when the person takes the range away with the control of [clearable].
  final VoidCallback? onClear;
  @override
  State<DateRangePicker> createState() => _DateRangePickerState();
}

class _DateRangePickerState extends State<DateRangePicker> {
  // Read in build: the months are built in the sheet's route, away from the closest Labels.
  late BuiltInLabels _labels;
  String get _startLabel => widget.startLabel ?? _labels.start;
  String get _endLabel => widget.endLabel ?? _labels.end;
  String get _doneLabel => widget.doneLabel ?? _labels.done;
  late bool _open = widget.defaultOpen && !widget.disabled;
  DateTime? _pending;
  late int _opening = _openingMonth();
  final ScrollController _scroll = ScrollController();
  final Set<int> _mountedMonths = {};
  DateTime? _focusedDay;
  int _focusSeq = 0;

  int _openingMonth() => _clampMonth(
    _month(widget.value?.start ?? DateTime.now()),
    widget.min == null ? 0 : _month(widget.min!),
    widget.max == null ? 119999 : _month(widget.max!),
  );

  @override
  void didUpdateWidget(DateRangePicker old) {
    super.didUpdateWidget(old);
    if (widget.disabled) {
      _pending = null;
      _open = false;
    }
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _close() => setState(() {
    _pending = null;
    _focusedDay = null;
    _open = false;
  });

  /// The start for which the days after it were asked for, up to which day, and the first of them
  /// that cannot be chosen: a calendar without a last day has no end to ask up to.
  DateTime? _askedFor, _askedTo, _barrier;

  bool _isUnavailable(DateTime day) =>
      widget.isDateUnavailable?.call(day) ?? false;

  /// Whether a range from [start] to [day] would hold a day that cannot be chosen.
  bool _isBarred(DateTime start, DateTime day) {
    if (widget.isDateUnavailable == null) return false;
    if (_askedFor != start) {
      _askedFor = _askedTo = start;
      _barrier = null;
    }
    while (_barrier == null && _askedTo!.isBefore(day)) {
      final next = _askedTo!.add(const Duration(days: 1));
      _askedTo = next;
      if (_isUnavailable(next)) _barrier = next;
    }
    return _barrier != null && !day.isBefore(_barrier!);
  }

  bool _canChoose(DateTime day) {
    if (_isUnavailable(day)) return false;
    final start = _pending;
    if (start == null || day.isBefore(start)) return true;
    final nights = day.difference(start).inDays;
    return nights >= widget.minLength &&
        (widget.maxLength == null || nights <= widget.maxLength!) &&
        !_isBarred(start, day);
  }

  void _choose(DateTime date) {
    if (!_canChoose(date)) return;
    final start = _pending;
    if (start == null || date.isBefore(start)) {
      setState(() => _pending = date);
      return;
    }
    setState(() => _pending = null);
    widget.onChanged(DateRange(start: start, end: date));
  }

  void _navigate(DateTime from, DateTime target) {
    final lo = widget.min == null ? null : _day(widget.min!);
    final hi = widget.max == null ? null : _day(widget.max!);
    if (lo != null && hi != null && lo.isAfter(hi)) return;
    var next = _clampDay(target, lo, hi);
    if (!_canChoose(next)) {
      final start = _pending;
      if (start != null && !next.isBefore(start)) {
        final nights = next.difference(start).inDays;
        if (nights < widget.minLength) {
          next = next.isBefore(from)
              ? start.subtract(const Duration(days: 1))
              : start.add(Duration(days: widget.minLength));
        } else if (widget.maxLength != null && nights > widget.maxLength!) {
          next = start.add(Duration(days: widget.maxLength!));
        }
      }
      next = _clampDay(next, lo, hi);
      final open = _reach(from, next, lo, hi, _canChoose);
      if (open == null) return;
      next = open;
    }
    final targetMonth = _month(next);
    final recenter = !_mountedMonths.contains(targetMonth);
    setState(() {
      _focusedDay = next;
      _focusSeq++;
      if (recenter) _opening = targetMonth;
    });
    if (recenter && _scroll.hasClients) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _scroll.hasClients) _scroll.jumpTo(0);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    _labels = Labels.of(context);
    final names = _DateNames.of(context), theme = AcmeTheme.of(context);
    final value = widget.value;
    final shown = value == null
        ? null
        : _day(value.start) == _day(value.end)
        ? names.medium.format(value.start)
        : '${names.medium.format(value.start)} – ${names.medium.format(value.end)}';
    final start = _pending ?? value?.start,
        end = _pending == null ? value?.end : null;
    final minMonth = widget.min == null ? null : _month(widget.min!);
    final maxMonth = widget.max == null ? null : _month(widget.max!);
    final int first, last;
    if (minMonth != null && maxMonth != null && minMonth > maxMonth) {
      first = last = _opening.clamp(0, 119999);
    } else {
      final anchor = _clampMonth(_opening, minMonth ?? 0, maxMonth ?? 119999);
      first = minMonth ?? math.max(0, anchor - 12);
      last = maxMonth ?? math.max(first, math.min(119999, anchor + 24));
    }
    final center = _clampMonth(_opening, first, last);
    const centerKey = ValueKey('opening-month');
    Widget month(int index) => Padding(
      padding: EdgeInsets.only(bottom: theme.space.s3),
      child: Column(
        children: [
          Semantics(
            header: true,
            child: Padding(
              padding: EdgeInsets.all(theme.space.s2),
              child: Text(
                names.month.format(_first(index)),
                style: theme.text(
                  theme.typography.bodyStrong,
                  theme.colors.datePickerHeading,
                ),
              ),
            ),
          ),
          _MonthGrid(
            month: index,
            names: names,
            min: widget.min,
            max: widget.max,
            start: start,
            end: end,
            startLabel: _startLabel,
            endLabel: _endLabel,
            allowed: _canChoose,
            choose: _choose,
            focusedDay: _focusedDay,
            focusSeq: _focusSeq,
            onNavigate: _navigate,
            onMonthMount: _mountedMonths.add,
            onMonthUnmount: _mountedMonths.remove,
          ),
        ],
      ),
    );
    Widget endpoint(String label, DateTime? day) => Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: theme.text(
              theme.typography.footnote,
              theme.colors.textSecondary,
            ),
          ),
          Text(
            day == null ? '—' : names.medium.format(day),
            style: theme.text(
              theme.typography.bodyStrong,
              theme.colors.textPrimary,
            ),
          ),
        ],
      ),
    );
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ChoiceField(
          label: widget.label,
          value: shown,
          placeholder: widget.placeholder,
          description: widget.description,
          error: widget.error,
          disabled: widget.disabled,
          onClear: widget.clearable && widget.value != null
              ? () => widget.onClear?.call()
              : null,
          open: _open,
          icon: IconName.calendar,
          onPressed: () => setState(() {
            _opening = _openingMonth();
            _pending = null;
            _focusedDay = null;
            _open = true;
          }),
        ),
        BottomSheet(
          open: _open,
          tall: true,
          title: widget.label,
          onClose: _close,
          child: Column(
            spacing: theme.space.s2,
            children: [
              Semantics(
                liveRegion: true,
                container: true,
                child: Row(
                  children: [
                    endpoint(_startLabel, start),
                    endpoint(_endLabel, end),
                  ],
                ),
              ),
              Expanded(
                child: ConstrainedBox(
                  constraints: BoxConstraints(
                    maxWidth: theme.sizes.calendarDay * 7,
                  ),
                  child: Column(
                    children: [
                      _Weekdays(names: names),
                      // A centered pair of slivers opens at the chosen month without building or measuring the preceding years.
                      Expanded(
                        child: CustomScrollView(
                          controller: _scroll,
                          center: centerKey,
                          physics: const ClampingScrollPhysics(),
                          slivers: [
                            SliverList.builder(
                              itemCount: center - first,
                              itemBuilder: (_, i) => month(center - i - 1),
                            ),
                            SliverList.builder(
                              key: centerKey,
                              itemCount: last - center + 1,
                              itemBuilder: (_, i) => month(center + i),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Button(
                label: _doneLabel,
                onPressed: _close,
                variant: ButtonVariant.primary,
                size: ControlSize.md,
                fullWidth: true,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Weekdays extends StatelessWidget {
  const _Weekdays({required this.names});
  final _DateNames names;
  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return ExcludeSemantics(
      child: Row(
        children: [
          for (final name in names.initials)
            Expanded(
              child: Center(
                child: Text(
                  name,
                  style: theme.text(
                    theme.typography.footnote,
                    theme.colors.datePickerWeekday,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _MonthGrid extends StatefulWidget {
  const _MonthGrid({
    required this.month,
    required this.names,
    required this.choose,
    this.start,
    this.end,
    this.min,
    this.max,
    this.allowed,
    this.startLabel,
    this.endLabel,
    this.focusedDay,
    this.focusSeq = 0,
    this.onNavigate,
    this.onMonthMount,
    this.onMonthUnmount,
  });
  final int month;
  final _DateNames names;
  final DateTime? start, end, min, max, focusedDay;
  final int focusSeq;
  final String? startLabel, endLabel;
  final ValueChanged<DateTime> choose;
  final bool Function(DateTime day)? allowed;
  final void Function(DateTime from, DateTime target)? onNavigate;
  final ValueChanged<int>? onMonthMount;
  final ValueChanged<int>? onMonthUnmount;

  @override
  State<_MonthGrid> createState() => _MonthGridState();
}

class _MonthGridState extends State<_MonthGrid> {
  final Map<int, FocusNode> _nodes = {};

  FocusNode _nodeFor(int day) => _nodes.putIfAbsent(day, FocusNode.new);

  @override
  void initState() {
    super.initState();
    widget.onMonthMount?.call(widget.month);
    _scheduleFocusIfTarget();
  }

  @override
  void didUpdateWidget(_MonthGrid old) {
    super.didUpdateWidget(old);
    if (old.month != widget.month) {
      old.onMonthUnmount?.call(old.month);
      widget.onMonthMount?.call(widget.month);
    }
    if (widget.focusSeq != old.focusSeq ||
        widget.month != old.month ||
        widget.focusedDay != old.focusedDay) {
      _scheduleFocusIfTarget();
    }
  }

  @override
  void dispose() {
    widget.onMonthUnmount?.call(widget.month);
    for (final node in _nodes.values) {
      node.dispose();
    }
    super.dispose();
  }

  void _scheduleFocusIfTarget() {
    final target = widget.focusedDay;
    if (target == null || _month(target) != widget.month) return;
    final day = target.day;
    final seq = widget.focusSeq;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || widget.focusSeq != seq) return;
      final node = _nodes[day];
      if (node == null || !node.canRequestFocus) return;
      node.requestFocus();
      if (node.context case final ctx?) {
        Scrollable.ensureVisible(ctx);
      }
    });
  }

  DateTime? _focusedDateInMonth() {
    final first = _first(widget.month);
    for (final entry in _nodes.entries) {
      if (entry.value.hasFocus) {
        return DateTime.utc(first.year, first.month, entry.key);
      }
    }
    return null;
  }

  void _moveTo(DateTime current, DateTime rawTarget) {
    final lo = widget.min == null ? null : _day(widget.min!);
    final hi = widget.max == null ? null : _day(widget.max!);
    if (lo != null && hi != null && lo.isAfter(hi)) return;
    final clamped = _clampDay(rawTarget, lo, hi);
    if (_month(clamped) == widget.month &&
        (widget.allowed?.call(clamped) ?? true)) {
      final node = _nodes[clamped.day];
      if (node != null && node.canRequestFocus) {
        node.requestFocus();
        if (node.context case final ctx?) {
          Scrollable.ensureVisible(ctx);
        }
        return;
      }
    }
    widget.onNavigate?.call(current, rawTarget);
  }

  void _stepDays(int days) {
    final current = _focusedDateInMonth();
    if (current == null) return;
    _moveTo(current, current.add(Duration(days: days)));
  }

  void _stepMonths(int months) {
    final current = _focusedDateInMonth();
    if (current == null) return;
    _moveTo(current, _addMonths(current, months));
  }

  void _stepWeekEdge({required bool start}) {
    final current = _focusedDateInMonth();
    if (current == null) return;
    final col = (current.weekday - widget.names.firstWeekday) % 7;
    final delta = start ? -col : 6 - col;
    _moveTo(current, current.add(Duration(days: delta)));
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final first = _first(widget.month),
        count = DateTime.utc(first.year, first.month + 1, 0).day;
    final offset = (first.weekday - widget.names.firstWeekday) % 7,
        rows = (offset + count + 6) ~/ 7;
    final a = widget.start == null ? null : _day(widget.start!),
        b = widget.end == null ? null : _day(widget.end!),
        lo = widget.min == null ? null : _day(widget.min!),
        hi = widget.max == null ? null : _day(widget.max!);
    final today = _day(DateTime.now());
    return CallbackShortcuts(
      bindings: {
        const SingleActivator(LogicalKeyboardKey.arrowLeft): () =>
            _stepDays(rtl ? 1 : -1),
        const SingleActivator(LogicalKeyboardKey.arrowRight): () =>
            _stepDays(rtl ? -1 : 1),
        const SingleActivator(LogicalKeyboardKey.arrowUp): () => _stepDays(-7),
        const SingleActivator(LogicalKeyboardKey.arrowDown): () => _stepDays(7),
        const SingleActivator(LogicalKeyboardKey.home): () =>
            _stepWeekEdge(start: true),
        const SingleActivator(LogicalKeyboardKey.end): () =>
            _stepWeekEdge(start: false),
        const SingleActivator(LogicalKeyboardKey.pageUp): () => _stepMonths(-1),
        const SingleActivator(LogicalKeyboardKey.pageDown): () =>
            _stepMonths(1),
        const SingleActivator(LogicalKeyboardKey.pageUp, shift: true): () =>
            _stepMonths(-12),
        const SingleActivator(LogicalKeyboardKey.pageDown, shift: true): () =>
            _stepMonths(12),
      },
      child: Semantics(
        container: true,
        explicitChildNodes: true,
        label: widget.names.month.format(first),
        child: LayoutBuilder(
          builder: (context, box) {
            final cell = math.min(theme.sizes.calendarDay, box.maxWidth / 7);
            Widget dayCell(int row, int col) {
              final number = row * 7 + col - offset + 1;
              if (number < 1 || number > count) {
                return SizedBox(width: cell, height: theme.sizes.calendarDay);
              }
              final day = DateTime.utc(first.year, first.month, number);
              final isStart = day == a,
                  isEnd = day == b,
                  edge = isStart || isEnd,
                  between =
                      a != null &&
                      b != null &&
                      !day.isBefore(a) &&
                      !day.isAfter(b);
              final band =
                  between &&
                  a != b &&
                  !(isStart && col == 6) &&
                  !(isEnd && col == 0);
              final enabled =
                  (lo == null || !day.isBefore(lo)) &&
                  (hi == null || !day.isAfter(hi)) &&
                  (widget.allowed?.call(day) ?? true);
              final color = edge
                  ? c.datePickerSelectedText
                  : !enabled
                  ? c.datePickerDisabledText
                  : day == today
                  ? c.datePickerTodayText
                  : between
                  ? c.datePickerRangeText
                  : c.datePickerDayText;
              final full = [
                if (isStart && widget.startLabel != null) widget.startLabel!,
                if (isEnd && widget.endLabel != null) widget.endLabel!,
                widget.names.full.format(day),
              ].join(', ');
              final corner = Radius.circular(theme.radius.full);
              return SizedBox(
                width: cell,
                height: theme.sizes.calendarDay,
                child: Semantics(
                  key: ValueKey(_key(day)),
                  label: full,
                  button: true,
                  selected: edge || between,
                  enabled: enabled,
                  child: Pressable(
                    minTarget: false,
                    focusNode: _nodeFor(number),
                    onPressed: enabled ? () => widget.choose(day) : null,
                    radius: BorderRadius.circular(theme.radius.full),
                    builder: (pressed, hover) => Stack(
                      alignment: Alignment.center,
                      children: [
                        if (band)
                          PositionedDirectional(
                            start: isStart ? cell / 2 : 0,
                            end: isEnd ? cell / 2 : 0,
                            height: cell,
                            child: DecoratedBox(
                              decoration: BoxDecoration(
                                color: c.datePickerRangeBackground,
                                borderRadius:
                                    BorderRadiusDirectional.horizontal(
                                      start: col == 0 ? corner : Radius.zero,
                                      end: col == 6 ? corner : Radius.zero,
                                    ),
                              ),
                            ),
                          ),
                        Container(
                          width: cell,
                          height: cell,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: edge
                                ? (pressed
                                      ? c.datePickerSelectedBackgroundPressed
                                      : hover
                                      ? c.datePickerSelectedBackgroundHover
                                      : c.datePickerSelectedBackground)
                                : pressed
                                ? (between
                                      ? c.datePickerRangeBackgroundPressed
                                      : c.datePickerDayBackgroundPressed)
                                : hover
                                ? (between
                                      ? c.datePickerRangeBackgroundHover
                                      : c.datePickerDayBackgroundHover)
                                : null,
                            border: day == today && !edge
                                ? Border.all(
                                    width: theme.border.widthThin,
                                    color: c.datePickerTodayBorder,
                                  )
                                : null,
                          ),
                          child: ExcludeSemantics(
                            child: Text(
                              widget.names.number.format(day),
                              style: theme.text(
                                edge
                                    ? theme.typography.bodyStrong
                                    : theme.typography.body,
                                color,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }

            return Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (var row = 0; row < rows; row++)
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      for (var col = 0; col < 7; col++) dayCell(row, col),
                    ],
                  ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// Inline calendar grid for choosing a single day without opening a sheet.
class Calendar extends StatefulWidget {
  const Calendar({
    super.key,
    required this.label,
    this.value,
    this.min,
    this.max,
    this.isDateUnavailable,
    this.disabled = false,
    this.previousLabel,
    this.nextLabel,
    this.onChanged,
  });

  final String label;
  final DateTime? value;
  final DateTime? min;
  final DateTime? max;

  /// Whether a day cannot be chosen, though it is between [min] and [max]: one that is booked, or
  /// a day of the weekend. It gets the days as [onChanged] does, is asked for each day shown, and
  /// the keys pass over such a day.
  final bool Function(DateTime day)? isDateUnavailable;

  final bool disabled;

  /// Names the month buttons for a screen reader: the `previousMonth` and `nextMonth` of the
  /// closest [Labels] unless set.
  final String? previousLabel;
  final String? nextLabel;
  final ValueChanged<DateTime>? onChanged;

  @override
  State<Calendar> createState() => _CalendarState();
}

class _CalendarState extends State<Calendar> {
  int _opening() => _clampMonth(
    _month(widget.value ?? DateTime.now()),
    widget.min == null ? 0 : _month(widget.min!),
    widget.max == null ? 119999 : _month(widget.max!),
  );

  late int _shown = _opening();
  DateTime? _focusedDay;
  int _focusSeq = 0;

  @override
  void didUpdateWidget(Calendar old) {
    super.didUpdateWidget(old);
    if (widget.value != old.value && widget.value != null) {
      final min = widget.min == null ? 0 : _month(widget.min!);
      final max = widget.max == null ? 119999 : _month(widget.max!);
      _shown = _clampMonth(_month(widget.value!), min, max);
    }
  }

  bool _choosable(DateTime day) =>
      !widget.disabled && !(widget.isDateUnavailable?.call(day) ?? false);

  void _navigate(DateTime from, DateTime target) {
    if (widget.disabled) return;
    final lo = widget.min == null ? null : _day(widget.min!);
    final hi = widget.max == null ? null : _day(widget.max!);
    if (lo != null && hi != null && lo.isAfter(hi)) return;
    final next = _reach(from, _clampDay(target, lo, hi), lo, hi, _choosable);
    if (next == null) return;
    setState(() {
      _shown = _month(next);
      _focusedDay = next;
      _focusSeq++;
    });
  }

  @override
  Widget build(BuildContext context) {
    final labels = Labels.of(context);
    final names = _DateNames.of(context);
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final min = widget.min == null ? 0 : _month(widget.min!);
    final max = widget.max == null ? 119999 : _month(widget.max!);
    final validBounds = min <= max;
    final shown = _clampMonth(_shown, min, max);
    final prevLabel = widget.previousLabel ?? labels.previousMonth;
    final nextLabel = widget.nextLabel ?? labels.nextMonth;

    return Semantics(
      container: true,
      label: widget.label,
      enabled: !widget.disabled,
      child: Opacity(
        opacity: widget.disabled ? 0.6 : 1,
        child: Container(
          padding: EdgeInsets.all(theme.space.s3),
          decoration: BoxDecoration(
            color: c.backgroundSurface,
            borderRadius: BorderRadius.circular(theme.radius.lg),
            border: Border.all(
              color: c.borderDefault,
              width: theme.border.widthThin,
            ),
          ),
          child: Center(
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: theme.sizes.calendarDay * 7,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                spacing: theme.space.s2,
                children: [
                  Row(
                    children: [
                      _MonthButton(
                        label: prevLabel,
                        earlier: true,
                        onPressed:
                            !widget.disabled && validBounds && shown > min
                            ? () => setState(() => _shown = shown - 1)
                            : null,
                      ),
                      Expanded(
                        child: Semantics(
                          header: true,
                          liveRegion: true,
                          child: Text(
                            names.month.format(_first(shown)),
                            textAlign: TextAlign.center,
                            style: theme.text(
                              theme.typography.bodyStrong,
                              c.datePickerHeading,
                            ),
                          ),
                        ),
                      ),
                      _MonthButton(
                        label: nextLabel,
                        earlier: false,
                        onPressed:
                            !widget.disabled && validBounds && shown < max
                            ? () => setState(() => _shown = shown + 1)
                            : null,
                      ),
                    ],
                  ),
                  _Weekdays(names: names),
                  _MonthGrid(
                    month: shown,
                    names: names,
                    min: widget.min,
                    max: widget.max,
                    start: widget.value,
                    end: widget.value,
                    allowed: _choosable,
                    focusedDay: _focusedDay,
                    focusSeq: _focusSeq,
                    onNavigate: _navigate,
                    choose: (date) {
                      if (!widget.disabled) {
                        widget.onChanged?.call(date);
                      }
                    },
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
