import 'dart:async';
import 'dart:ui' show SemanticsRole;
import 'dart:math' as math;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/semantics.dart' show FocusSemanticEvent;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide Icon;

import 'calendars.dart' show shortTime;
import 'choice_rows.dart';
import 'clear_control.dart';
import 'diacritics.dart' show foldText;
import 'fields.dart';
import 'icon.dart';
import 'labels.dart';
import 'modals.dart';
import 'overlay_scope.dart';
import 'picker_scope.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';
import 'tokens/types.dart';

enum MenuTriggerMode { press, context }

enum MenuAlign { start, end }

class MenuItem {
  const MenuItem({
    required String this.label,
    required this.onSelected,
    this.icon,
    this.shortcut,
    this.danger = false,
    this.disabled = false,
    this.selected = false,
  }) : items = null;

  /// More items under one name, in place of something to do. With a pointer they open in a menu of
  /// their own beside the row; on touch the sheet shows them in place of the others, with a way
  /// back. Any of them may be a submenu again.
  const MenuItem.submenu({
    required String this.label,
    required List<MenuItem> this.items,
    this.icon,
    this.disabled = false,
  }) : onSelected = null,
       shortcut = null,
       danger = false,
       selected = false;
  const MenuItem.separator()
    : label = null,
      items = null,
      onSelected = null,
      icon = null,
      shortcut = null,
      danger = false,
      disabled = true,
      selected = false;
  final List<MenuItem>? items;
  final String? shortcut;
  final String? label;
  final VoidCallback? onSelected;
  final IconName? icon;
  final bool danger, disabled, selected;
}

class SelectOption<T> {
  const SelectOption({
    required this.value,
    required this.label,
    this.description,
    this.disabled = false,
    this.group,
  });
  final T value;
  final String label;
  final String? description;

  /// Shown and not to be chosen; the keys pass over it.
  final bool disabled;

  /// The name of the group it is listed in. The options of a group are listed together under it,
  /// the groups in the order they are first given, and those without one under no name.
  final String? group;
}

/// [options] as they are listed: those of a group together, where the first of them stands. The
/// same as the web's (`listedOptions`).
@visibleForTesting
List<SelectOption<T>> listedOptions<T>(List<SelectOption<T>> options) {
  if (options.every((option) => option.group == null)) return options;
  final groups = <String?, List<SelectOption<T>>>{};
  for (final option in options) {
    (groups[option.group] ??= []).add(option);
  }
  return [for (final group in groups.values) ...group];
}

class Menu extends StatelessWidget {
  const Menu({
    super.key,
    required this.label,
    required this.trigger,
    required this.items,
    this.triggerMode = MenuTriggerMode.press,
    this.align = MenuAlign.start,
    this.defaultOpen = false,
  });
  final String label;
  final Widget Function(VoidCallback show) trigger;
  final List<MenuItem> items;
  final MenuTriggerMode triggerMode;
  final MenuAlign align;
  final bool defaultOpen;
  @override
  Widget build(BuildContext context) => _Choices(
    label: label,
    defaultOpen: defaultOpen,
    align: align,
    contextual: triggerMode == MenuTriggerMode.context,
    trigger: (open, show) => Semantics(
      expanded: open,
      child: triggerMode == MenuTriggerMode.context
          ? _ContextRegion(show: show, child: trigger(() {}))
          : trigger(show),
    ),
    entries: _entriesOf(items),
  );

  static List<_ChoiceEntry> _entriesOf(List<MenuItem> items) => [
    for (final item in items)
      if (item.label case final name?)
        _ChoiceEntry(
          label: name,
          entries: switch (item.items) {
            final items? => _entriesOf(items),
            null => null,
          },
          shortcut: item.shortcut,
          icon: item.icon,
          selected: item.selected,
          danger: item.danger,
          disabled: item.disabled,
          onSelected: item.onSelected,
        )
      else
        const _ChoiceEntry.separator(),
  ];
}

/// What a menu in context mode opens from: a long press or the secondary button on it, and,
/// since neither is there for a keyboard, Shift+F10 or the ContextMenu key while it or a control
/// in it has the focus, as on the web. It takes the focus itself too, so that the keys reach a
/// region with no control in it.
class _ContextRegion extends StatefulWidget {
  const _ContextRegion({required this.show, required this.child});
  final VoidCallback show;
  final Widget child;
  @override
  State<_ContextRegion> createState() => _ContextRegionState();
}

class _ContextRegionState extends State<_ContextRegion> {
  final _node = FocusNode(debugLabel: 'context menu region');
  bool _ring = false;

  @override
  void initState() {
    super.initState();
    _node.addListener(_update);
    FocusManager.instance.addHighlightModeListener(_modeChanged);
  }

  @override
  void dispose() {
    FocusManager.instance.removeHighlightModeListener(_modeChanged);
    _node.removeListener(_update);
    _node.dispose();
    super.dispose();
  }

  void _modeChanged(FocusHighlightMode _) => _update();

  // The ring is the region's own: a control in it that has the focus draws its own, and a press
  // draws none, as a Pressable's does not.
  void _update() {
    final ring =
        _node.hasPrimaryFocus &&
        FocusManager.instance.highlightMode == FocusHighlightMode.traditional;
    if (ring != _ring) setState(() => _ring = ring);
  }

  KeyEventResult _key(FocusNode _, KeyEvent event) {
    final keys = HardwareKeyboard.instance;
    if (event is! KeyDownEvent ||
        keys.isControlPressed ||
        keys.isAltPressed ||
        keys.isMetaPressed) {
      return KeyEventResult.ignored;
    }
    if (event.logicalKey == LogicalKeyboardKey.contextMenu ||
        (keys.isShiftPressed && event.logicalKey == LogicalKeyboardKey.f10)) {
      widget.show();
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return Focus(
      focusNode: _node,
      onKeyEvent: _key,
      child: DecoratedBox(
        position: DecorationPosition.foreground,
        decoration: BoxDecoration(
          border: _ring
              ? Border.all(
                  color: theme.colors.borderFocus,
                  width: theme.focus.width,
                  strokeAlign: BorderSide.strokeAlignOutside,
                )
              : null,
        ),
        child: GestureDetector(
          onLongPress: widget.show,
          onSecondaryTap: widget.show,
          child: widget.child,
        ),
      ),
    );
  }
}

class Select<T> extends StatelessWidget {
  const Select({
    super.key,
    required this.label,
    required this.options,
    this.value,
    required this.onChanged,
    this.placeholder,
    this.description,
    this.error,
    this.disabled = false,
    this.clearable = false,
    this.onClear,
    this.defaultOpen = false,
  }) : values = null,
       onValuesChanged = null;

  /// A select of several: any number of its options can be chosen. Each option is a check box,
  /// and checking one or not calls [onValuesChanged] with every chosen value and leaves the list
  /// open, until a tap outside, Escape or Back closes it. The field shows the chosen options'
  /// labels in the options' order, joined by commas.
  const Select.multiple({
    super.key,
    required this.label,
    required this.options,
    required Set<T> this.values,
    required ValueChanged<Set<T>> this.onValuesChanged,
    this.placeholder,
    this.description,
    this.error,
    this.disabled = false,
    this.clearable = false,
    this.onClear,
    this.defaultOpen = false,
  }) : value = null,
       onChanged = _ignore;

  static void _ignore(Object? _) {}

  final String label;
  final List<SelectOption<T>> options;
  final T? value;
  final ValueChanged<T> onChanged;

  /// The chosen values of a select made with [Select.multiple], and null otherwise.
  final Set<T>? values;

  /// Called with the chosen values of a select made with [Select.multiple], in the options'
  /// order.
  final ValueChanged<Set<T>>? onValuesChanged;
  final String? placeholder, description, error;
  final bool disabled, defaultOpen;

  /// Shows a control in the field that takes the choice away, while there is one. It calls [onClear];
  /// the field shows what the app then gives it.
  final bool clearable;

  /// Called when the person takes the choice away with the control of [clearable], after
  /// [onValuesChanged] with none where there are several.
  final VoidCallback? onClear;

  bool _chosen(T option) => values?.contains(option) ?? option == value;

  @override
  Widget build(BuildContext context) {
    final options = listedOptions(this.options);
    return _Choices(
      label: label,
      defaultOpen: defaultOpen && !disabled,
      disabled: disabled,
      matchWidth: true,
      trigger: (open, show) => ChoiceField(
        label: label,
        // In the options' order, as the web's field shows them.
        value: switch ([
          for (final option in options)
            if (_chosen(option.value)) option.label,
        ]) {
          [] => null,
          final labels => labels.join(', '),
        },
        placeholder: placeholder,
        description: description,
        error: error,
        icon: IconName.chevronDown,
        open: open,
        disabled: disabled,
        onClear: clearable && (values?.isNotEmpty ?? value != null)
            ? () {
                onValuesChanged?.call({});
                onClear?.call();
              }
            : null,
        onPressed: show,
      ),
      entries: [
        for (final item in options)
          _ChoiceEntry(
            label: item.label,
            description: item.description,
            group: item.group,
            radio: values == null,
            checkbox: values != null,
            selected: _chosen(item.value),
            disabled: item.disabled,
            onSelected: () => switch ((values, onValuesChanged)) {
              (final chosen?, final report?) => report(
                toggledValues(options, chosen, item.value),
              ),
              _ => onChanged(item.value),
            },
          ),
      ],
    );
  }
}

/// Minutes from one time a [TimePicker] offers to the next, unless it is given a step.
const timePickerDefaultStep = 30;

const _minutesInDay = 24 * 60;

/// Minutes after midnight of a strict `HH:MM` time on a 24-hour clock, or null for anything
/// else.
@visibleForTesting
int? parseTime(String? value) {
  final match = value == null
      ? null
      : RegExp(r'^(\d{2}):(\d{2})$').firstMatch(value);
  if (match == null) return null;
  final hours = int.parse(match[1]!), minutes = int.parse(match[2]!);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

/// Minutes after midnight written as `HH:MM`.
@visibleForTesting
String isoTime(int minutes) =>
    '${(minutes ~/ 60).toString().padLeft(2, '0')}:'
    '${(minutes % 60).toString().padLeft(2, '0')}';

/// The times a picker offers, in minutes after midnight: from [min] to [max], [step] apart. A
/// step of less than a minute or more than a day is taken as 30. A chosen time between two
/// steps, or outside them, is offered too, in its place, so the field and the list both show
/// it. The same as the web libraries' `timeOptions`.
@visibleForTesting
List<int> timeMinutes({String? min, String? max, int? step, String? value}) {
  final first = parseTime(min) ?? 0;
  final last = parseTime(max) ?? _minutesInDay - 1;
  final every = step != null && step >= 1 && step <= _minutesInDay
      ? step
      : timePickerDefaultStep;
  final times = [for (var m = first; m <= last; m += every) m];
  final chosen = parseTime(value);
  if (chosen != null && !times.contains(chosen)) {
    times
      ..add(chosen)
      ..sort();
  }
  return times;
}

/// A field for choosing a time of day. Closed, it looks like a [Select] with a clock: the chosen
/// time on the clock of the locale in effect ("9:30 AM", "09:30"). Pressed, it opens the times
/// from [min] to [max], [step] minutes apart, as a [Select] opens its options: with a pointer a
/// list under the field, on touch a [BottomSheet] titled with [label], with the chosen time
/// checked. Choosing one calls [onChanged] with it as `HH:MM` on a 24-hour clock and closes the
/// list.
class TimePicker extends StatelessWidget {
  const TimePicker({
    super.key,
    required this.label,
    this.value,
    required this.onChanged,
    this.min,
    this.max,
    this.step = timePickerDefaultStep,
    this.placeholder,
    this.description,
    this.error,
    this.disabled = false,
    this.clearable = false,
    this.onClear,
    this.defaultOpen = false,
  });

  final String label;

  /// The chosen time as `HH:MM`, or null while none is chosen.
  final String? value;
  final ValueChanged<String> onChanged;

  /// The first time offered, as `HH:MM`. Midnight unless set.
  final String? min;

  /// The last time that may be offered. A minute to midnight unless set.
  final String? max;

  /// Minutes from one time offered to the next, from [min].
  final int step;
  final String? placeholder, description, error;
  final bool disabled, defaultOpen;

  /// Shows a control in the field that takes the time away, while there is one. It calls [onClear];
  /// the field shows what the app then gives it.
  final bool clearable;

  /// Called when the person takes the time away with the control of [clearable].
  final VoidCallback? onClear;

  @override
  Widget build(BuildContext context) {
    final chosen = parseTime(value);
    final times = timeMinutes(min: min, max: max, step: step, value: value);
    return _Choices(
      label: label,
      defaultOpen: defaultOpen && !disabled,
      disabled: disabled,
      matchWidth: true,
      trigger: (open, show) => ChoiceField(
        label: label,
        value: chosen == null ? null : shortTime(context, chosen),
        placeholder: placeholder,
        description: description,
        error: error,
        icon: IconName.clock,
        open: open,
        disabled: disabled,
        onClear: clearable && value != null ? () => onClear?.call() : null,
        onPressed: show,
      ),
      entries: [
        for (final minutes in times)
          _ChoiceEntry(
            label: shortTime(context, minutes),
            radio: true,
            selected: minutes == chosen,
            onSelected: () => onChanged(isoTime(minutes)),
          ),
      ],
    );
  }
}

/// [values] with [option] added, or taken away if it is there, in the options' order: the order
/// a select of several reports, whatever order they were chosen in.
@visibleForTesting
Set<T> toggledValues<T>(
  List<SelectOption<T>> options,
  Set<T> values,
  T option,
) {
  final next = values.contains(option)
      ? values.difference({option})
      : values.union({option});
  return {
    for (final item in options)
      if (next.contains(item.value)) item.value,
  };
}

class ChoiceField extends StatefulWidget {
  const ChoiceField({
    super.key,
    required this.label,
    this.value,
    this.placeholder,
    this.description,
    this.error,
    required this.icon,
    required this.open,
    required this.disabled,
    this.onClear,
    required this.onPressed,
  });
  final String label;
  final String? value, placeholder, description, error;
  final IconName icon;
  final bool open, disabled;

  /// Takes the choice away. With it, and while the field is not [disabled], the field has a
  /// control for that.
  final VoidCallback? onClear;
  final VoidCallback onPressed;
  @override
  State<ChoiceField> createState() => _ChoiceFieldState();
}

class _ChoiceFieldState extends State<ChoiceField> {
  final _focus = FocusNode();

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  void _clear() {
    // With a pointer the list may be open under the field, which a press on it then closes.
    if (widget.open) widget.onPressed();
    returnToField(_focus);
    widget.onClear?.call();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final value = widget.value, disabled = widget.disabled;
    final clears = widget.onClear != null && !disabled;
    final overIcon = clears && ClearOverIcon.of(context);
    final sizes = theme.sizes;
    return FieldFrame(
      label: widget.label,
      description: widget.description,
      error: widget.error,
      // The control lies over the field and not inside it, whose own semantics leave out what it
      // draws.
      child: Stack(
        fit: StackFit.passthrough,
        children: [
          Semantics(
            label: widget.label,
            value: value ?? widget.placeholder,
            hint: widget.error ?? widget.description,
            expanded: widget.open,
            enabled: !disabled,
            button: true,
            child: Pressable(
              focusNode: _focus,
              onPressed: disabled ? null : widget.onPressed,
              radius: BorderRadius.circular(theme.radius.md),
              builder: (_, _) => FieldBox(
                disabled: disabled,
                invalid: widget.error != null,
                focused: widget.open,
                child: ExcludeSemantics(
                  child: Row(
                    spacing: theme.space.s2,
                    children: [
                      Expanded(
                        child: Text(
                          value ?? widget.placeholder ?? '',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.text(
                            theme.typography.body,
                            disabled
                                ? c.textDisabled
                                : value == null
                                ? c.fieldPlaceholder
                                : c.fieldText,
                          ),
                        ),
                      ),
                      if (clears && !overIcon) SizedBox(width: sizes.targetMin),
                      if (overIcon)
                        SizedBox(
                          width:
                              (sizes.targetMin + sizes.iconSm) / 2 -
                              theme.space.s1,
                        )
                      else
                        Icon(
                          widget.icon,
                          size: IconSize.sm,
                          color: c.fieldPlaceholder,
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          if (clears)
            PositionedDirectional(
              top: 0,
              bottom: 0,
              // Over the room the field leaves for it before its icon, or in its place.
              end: overIcon
                  ? theme.space.s3 + (sizes.iconSm - sizes.targetMin) / 2
                  : theme.space.s3 + sizes.iconSm + theme.space.s2,
              child: Center(
                child: ClearControl(label: widget.label, onPressed: _clear),
              ),
            ),
        ],
      ),
    );
  }
}

class _ChoiceEntry {
  const _ChoiceEntry({
    required this.label,
    required this.onSelected,
    this.description,
    this.group,
    this.shortcut,
    this.icon,
    this.danger = false,
    this.selected = false,
    this.radio = false,
    this.checkbox = false,
    this.disabled = false,
    this.entries,
  }) : separator = false;
  const _ChoiceEntry.separator()
    : separator = true,
      entries = null,
      label = '',
      description = null,
      group = null,
      shortcut = null,
      icon = null,
      danger = false,
      selected = false,
      radio = false,
      checkbox = false,
      disabled = true,
      onSelected = null;

  /// A [checkbox] entry is one of several that can be chosen: choosing it leaves the list open.
  final bool separator, danger, selected, radio, checkbox, disabled;
  final String label;
  final String? description, group, shortcut;
  final IconName? icon;
  final VoidCallback? onSelected;

  /// What it shows in place of being chosen: the entries of a submenu.
  final List<_ChoiceEntry>? entries;

  bool get opens => entries != null && !disabled;
}

/// The row at [index] of a list whose rows are in these groups. The first of a group has the
/// group's name over it, as one row, so that the rows keep their places for the keys and for the
/// rows a long list builds.
Widget _inGroup(
  AcmeThemeData theme,
  String? Function(int index) groupOf,
  int index,
  Widget row,
) {
  final name = groupOf(index);
  final first = index == 0;
  if (first ? name == null : name == groupOf(index - 1)) return row;
  return Padding(
    padding: EdgeInsets.only(top: first ? 0 : theme.space.s1),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (name != null)
          Semantics(
            container: true,
            header: true,
            child: Padding(
              padding: EdgeInsets.symmetric(
                horizontal: theme.space.s3,
                vertical: theme.space.s1,
              ),
              child: Text(
                name,
                style: theme
                    .text(theme.typography.footnote, theme.colors.textSecondary)
                    .copyWith(fontWeight: theme.typography.label.fontWeight),
              ),
            ),
          ),
        row,
      ],
    ),
  );
}

class _ChoiceRow extends StatelessWidget {
  const _ChoiceRow({
    required this.label,
    this.description,
    this.shortcut,
    this.icon,
    this.danger = false,
    this.selected = false,
    this.radio = false,
    this.checkbox = false,
    this.highlighted = false,
    this.button = false,
    this.expanded,
    this.focusNode,
    required this.onPressed,
  });
  final String label;
  final String? description, shortcut;
  final IconName? icon;

  /// Whether the submenu of the row is open beside it, for one that has a submenu.
  final bool? expanded;

  /// [highlighted] is the row the keys of a field that keeps the focus have reached, as a
  /// Combobox's rows are. A [button] is no item of a menu.
  final bool danger, selected, radio, checkbox, highlighted, button;
  final FocusNode? focusNode;
  final VoidCallback? onPressed;
  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final disabled = onPressed == null;
    final text = disabled
        ? c.menuTextDisabled
        : danger
        ? c.menuDangerText
        : c.menuText;
    final iconColor = disabled
        ? c.menuTextDisabled
        : danger
        ? text
        : c.menuIcon;
    return Semantics(
      container: true,
      excludeSemantics: true,
      label: label,
      hint: description,
      onTap: onPressed,
      button: button,
      role: button
          ? null
          : checkbox
          ? SemanticsRole.menuItemCheckbox
          : radio
          ? SemanticsRole.menuItemRadio
          : SemanticsRole.menuItem,
      checked: radio || checkbox ? selected : null,
      enabled: !disabled,
      selected: !radio && !checkbox && selected ? true : null,
      expanded: expanded,
      child: Pressable(
        focusNode: focusNode,
        onPressed: onPressed,
        builder: (pressed, hovered) => Container(
          constraints: BoxConstraints(minHeight: theme.sizes.listRowCompact),
          padding: EdgeInsets.symmetric(
            horizontal: theme.space.s3,
            vertical: theme.space.s2,
          ),
          decoration: BoxDecoration(
            color: pressed || hovered || highlighted || (expanded ?? false)
                ? (danger
                      ? c.menuDangerBackgroundHover
                      : pressed
                      ? c.menuItemBackgroundPressed
                      : c.menuItemBackgroundHover)
                : null,
            borderRadius: BorderRadius.circular(theme.radius.md),
          ),
          child: Row(
            spacing: theme.space.s3,
            children: [
              if (icon case final name?)
                Icon(name, size: IconSize.md, color: iconColor),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(label, style: theme.text(theme.typography.body, text)),
                    if (description case final desc?)
                      Text(
                        desc,
                        style: theme.text(
                          theme.typography.detail,
                          disabled ? c.menuTextDisabled : c.textSecondary,
                        ),
                      ),
                  ],
                ),
              ),
              if (shortcut case final keys?)
                Text(
                  keys,
                  style: theme
                      .text(theme.typography.footnote, text)
                      .copyWith(
                        fontFamily: theme.font.familyMono.firstOrNull,
                        fontFamilyFallback: theme.font.familyMono
                            .skip(1)
                            .toList(),
                      ),
                ),
              if (selected)
                Icon(
                  IconName.check,
                  color: disabled ? c.menuTextDisabled : c.menuIcon,
                  size: IconSize.sm,
                ),
              if (expanded != null)
                Icon(
                  IconName.chevronRight,
                  color: iconColor,
                  size: IconSize.sm,
                  directional: true,
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Choices extends StatefulWidget {
  const _Choices({
    required this.label,
    required this.trigger,
    required this.entries,
    required this.defaultOpen,
    this.disabled = false,
    this.align = MenuAlign.start,
    this.matchWidth = false,
    this.contextual = false,
  });
  final String label;
  final bool defaultOpen, disabled, matchWidth;

  /// Whether the list opens from a region it is the context menu of, and not from a control. A
  /// press in the region is then one outside the list like any other, and closes it.
  final bool contextual;
  final MenuAlign align;

  /// The control the list opens from, given whether it is open and what a press on it does:
  /// with a pointer it closes the open list, as on the web.
  final Widget Function(bool open, VoidCallback show) trigger;
  final List<_ChoiceEntry> entries;
  @override
  State<_Choices> createState() => _ChoicesState();
}

class _ChoicesState extends State<_Choices> {
  final _controller = MenuController();
  final _group = Object();
  bool _sheet = false;

  /// The submenus the sheet has gone into, each the place of its row in the list before it.
  List<int> _path = const [];

  /// The row the last step back came from.
  int? _left;
  final _title = GlobalKey(), _leftRow = GlobalKey();
  final _leftNode = FocusNode(debugLabel: 'row of the submenu left');
  bool get _pointer => AcmeTheme.of(context).input == Input.pointer;
  @override
  void initState() {
    super.initState();
    if (widget.defaultOpen) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _show();
      });
    }
  }

  @override
  void didUpdateWidget(_Choices old) {
    super.didUpdateWidget(old);
    if (widget.disabled && !old.disabled) {
      _sheet = false;
      if (_controller.isOpen) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted && widget.disabled && _controller.isOpen) {
            _controller.close();
          }
        });
      }
    }
  }

  @override
  void dispose() {
    _leftNode.dispose();
    super.dispose();
  }

  void _show() {
    if (widget.disabled) return;
    if (_pointer) {
      // The anchor closes an open list to open it again, which would be heard as both.
      if (!_controller.isOpen) _controller.open();
    } else {
      setState(() {
        _sheet = true;
        _path = const [];
        _left = null;
      });
    }
  }

  /// What the sheet shows, as far along [_path] as the entries still go: the app may take one away
  /// while its own are shown.
  ({String label, List<_ChoiceEntry> entries, List<int> path}) get _level {
    var label = widget.label, entries = widget.entries;
    final path = <int>[];
    for (final index in _path) {
      if (index >= entries.length) break;
      final entry = entries[index], more = entry.entries;
      if (more == null) break;
      label = entry.label;
      entries = more;
      path.add(index);
    }
    return (label: label, entries: entries, path: path);
  }

  void _goInto(int index) {
    setState(() {
      _path = [..._level.path, index];
      _left = null;
    });
    unawaited(_moveReader(_title));
  }

  void _goBack() {
    final path = _level.path;
    if (path.isEmpty) return;
    setState(() {
      _left = path.last;
      _path = path.sublist(0, path.length - 1);
    });
    unawaited(_moveReader(_leftRow));
  }

  /// Takes the place of a screen reader along as the sheet shows other rows: to the title of a
  /// submenu, and back to the row it opened from, which the keys go on from too.
  Future<void> _moveReader(GlobalKey target) async {
    // The sheet shows what is built here in the frame after.
    await WidgetsBinding.instance.endOfFrame;
    await WidgetsBinding.instance.endOfFrame;
    if (!mounted || !_sheet) return;
    final context = target.currentContext;
    if (context == null || !context.mounted) return;
    if (target == _leftRow) {
      _leftNode.requestFocus();
      await Scrollable.ensureVisible(context, alignment: 0.5);
      if (!context.mounted) return;
    }
    context.findRenderObject()?.sendSemanticsEvent(const FocusSemanticEvent());
  }

  void _pressed() {
    if (_pointer && _controller.isOpen && !widget.contextual) {
      _close();
    } else {
      _show();
    }
  }

  void _close() {
    if (_controller.isOpen) _controller.close();
    if (_sheet) setState(() => _sheet = false);
  }

  Widget _buildEntry(
    List<_ChoiceEntry> entries,
    int i, {
    FocusNode? node,
    bool open = false,
    required VoidCallback onOpen,
  }) {
    final theme = AcmeTheme.of(context), entry = entries[i];
    if (entry.separator) return _separator(theme);
    return _inGroup(
      theme,
      (index) => entries[index].group,
      i,
      _ChoiceRow(
        label: entry.label,
        description: entry.description,
        shortcut: _pointer ? entry.shortcut : null,
        icon: entry.icon,
        selected: entry.selected,
        danger: entry.danger,
        radio: entry.radio,
        checkbox: entry.checkbox,
        expanded: entry.entries == null ? null : open,
        focusNode: node,
        onPressed: entry.disabled
            ? null
            : entry.entries == null
            ? () => _choose(entry)
            : onOpen,
      ),
    );
  }

  Widget _separator(AcmeThemeData theme) => ColoredBox(
    color: theme.colors.menuBorder,
    child: SizedBox(height: theme.border.widthThin),
  );

  void _choose(_ChoiceEntry entry) {
    // Several are chosen one after another, so the list stays open.
    if (!entry.checkbox) _close();
    entry.onSelected?.call();
  }

  Widget _menu(String label, Widget rows) => Semantics(
    container: true,
    role: SemanticsRole.menu,
    label: label,
    explicitChildNodes: true,
    child: rows,
  );

  Widget _sheetRows(
    AcmeThemeData theme,
    ({String label, List<_ChoiceEntry> entries, List<int> path}) level,
  ) {
    final entries = level.entries;
    Widget row(int i) {
      final left = i == _left;
      final row = _buildEntry(
        entries,
        i,
        node: left ? _leftNode : null,
        onOpen: () => _goInto(i),
      );
      return left ? KeyedSubtree(key: _leftRow, child: row) : row;
    }

    if (entries.length < lazyRowsFrom) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [for (var i = 0; i < entries.length; i++) row(i)],
      );
    }
    return _SheetList(
      count: entries.length,
      // Near enough to the row it came back from for that one to be built.
      offset: (_left ?? 0) * theme.sizes.listRowCompact,
      row: row,
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    if (!_pointer) {
      final isOpen = _sheet && !widget.disabled;
      final level = _level;
      final isLarge = level.entries.length >= lazyRowsFrom;
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          widget.trigger(_sheet, _pressed),
          SheetPanel(
            open: isOpen,
            title: level.label,
            titleKey: _title,
            tall: isLarge,
            onClose: _close,
            onBack: level.path.isEmpty ? null : _goBack,
            // Stays over the rows, however many there are.
            header: level.path.isEmpty
                ? null
                : Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _BackRow(onPressed: _goBack),
                      _separator(theme),
                    ],
                  ),
            child: !isOpen
                ? const SizedBox.shrink()
                : KeyedSubtree(
                    // Other rows, which start at their own top.
                    key: ValueKey(level.path.join('.')),
                    child: _menu(level.label, _sheetRows(theme, level)),
                  ),
          ),
        ],
      );
    }
    final around = PressGroups.of(context);
    return RawMenuAnchor(
      controller: _controller,
      onOpen: () => setState(() {}),
      onClose: () => setState(() {}),
      builder: (_, controller, _) {
        final trigger = widget.trigger(controller.isOpen, _pressed);
        // A press on the control is its own to answer, not one outside the list.
        return widget.contextual
            ? trigger
            : TapRegion(groupId: _group, child: trigger);
      },
      overlayBuilder: (context, info) {
        final rect = info.anchorRect, screen = info.overlaySize;
        final width = math.min(
          screen.width,
          widget.matchWidth
              ? rect.width
              : math.max(rect.width, theme.space.s16 * 3),
        );
        final left =
            ((widget.align == MenuAlign.start) ==
                        (Directionality.of(context) == TextDirection.ltr)
                    ? rect.left
                    : rect.right - width)
                .clamp(0.0, screen.width - width);
        final below = screen.height - rect.bottom - theme.space.s1;
        final above = rect.top - theme.space.s1;
        final up =
            below < AcmeTheme.of(context).sizes.listRow * 3 && above > below;
        return Positioned(
          left: left,
          width: width,
          top: up ? null : rect.bottom + theme.space.s1,
          bottom: up ? screen.height - rect.top + theme.space.s1 : null,
          // The anchor no longer closes on a press outside by itself. Its own group is the one
          // of every list opened from this one, and it closes those on a press outside it, so
          // the list is a part of it too.
          child: OverlayRegion(
            outer: {...around, info.tapRegionGroupId}.toList(),
            group: _group,
            onPressOutside: _close,
            child: _PointerMenuPopup(
              entries: widget.entries,
              label: widget.label,
              maxHeight: math.max(0, up ? above : below),
              onClose: _close,
              onChoose: _choose,
              rowBuilder: _buildEntry,
              frame: _menu,
            ),
          ),
        );
      },
    );
  }
}

/// The way back from a submenu in a sheet, which the rest of its rows are under.
class _BackRow extends StatelessWidget {
  const _BackRow({required this.onPressed});
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => _ChoiceRow(
    label: Labels.of(context).back,
    icon: Directionality.of(context) == TextDirection.rtl
        ? IconName.chevronRight
        : IconName.chevronLeft,
    button: true,
    onPressed: onPressed,
  );
}

/// The rows of a sheet with too many to build at once, from [offset] on.
class _SheetList extends StatefulWidget {
  const _SheetList({
    required this.count,
    required this.offset,
    required this.row,
  });
  final int count;
  final double offset;
  final Widget Function(int index) row;
  @override
  State<_SheetList> createState() => _SheetListState();
}

class _SheetListState extends State<_SheetList> {
  late final _scroll = ScrollController(initialScrollOffset: widget.offset);

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ListView.builder(
    controller: _scroll,
    // The sheet keeps clear of the screen's edges itself.
    padding: EdgeInsets.zero,
    itemCount: widget.count,
    itemBuilder: (_, i) => widget.row(i),
  );
}

/// How long the pointer rests on a row before its submenu opens, and how long it may rest over
/// other rows on its way to one that is open before that closes.
const _hoverDelay = Duration(milliseconds: 200);
const _restDelay = Duration(milliseconds: 300);

/// Whether [point] is between [from] and the side of [target] that faces it: in the triangle the
/// pointer crosses on its way there.
bool _isToward(Offset point, Offset from, Rect target) {
  if (point == from) return true;
  final side = from.dx <= target.center.dx ? target.left : target.right;
  final way = side - from.dx;
  if (way == 0) return true;
  // How far along the way it is, by which the triangle has opened.
  final along = (point.dx - from.dx) / way;
  return along >= 0 &&
      along <= 1 &&
      point.dy >= from.dy + (target.top - from.dy) * along &&
      point.dy <= from.dy + (target.bottom - from.dy) * along;
}

/// A submenu beside its [row], its first row at the height of that one: on the end side, or on the
/// other where it has more room, and on the screen.
class _BesideRow extends SingleChildLayoutDelegate {
  const _BesideRow({
    required this.row,
    required this.width,
    required this.inset,
    required this.direction,
  });
  final Rect row;
  final double width;

  /// From the edge of a list to its rows. A submenu covers that much of the list before it.
  final double inset;
  final TextDirection direction;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) =>
      BoxConstraints(
        minWidth: math.min(width, constraints.maxWidth),
        maxWidth: math.min(width, constraints.maxWidth),
        maxHeight: constraints.maxHeight,
      );

  @override
  Offset getPositionForChild(Size size, Size childSize) {
    final left = row.left - childSize.width;
    final fitsRight = row.right + childSize.width <= size.width;
    final fitsLeft = left >= 0;
    final onRight = fitsRight != fitsLeft
        ? fitsRight
        : fitsRight
        ? direction == TextDirection.ltr
        : size.width - row.right >= row.left;
    return Offset(
      (onRight ? row.right : left).clamp(0.0, size.width - childSize.width),
      (row.top - inset).clamp(0.0, size.height - childSize.height),
    );
  }

  @override
  bool shouldRelayout(_BesideRow old) =>
      row != old.row ||
      width != old.width ||
      inset != old.inset ||
      direction != old.direction;
}

class _PointerMenuPopup extends StatefulWidget {
  const _PointerMenuPopup({
    super.key,
    required this.entries,
    required this.label,
    required this.maxHeight,
    required this.onClose,
    required this.onChoose,
    required this.rowBuilder,
    required this.frame,
    this.nested = false,
    this.focusFirst = true,
  });
  final List<_ChoiceEntry> entries;
  final String label;
  final double maxHeight;

  /// Closes this list: the submenu alone where it is [nested].
  final VoidCallback onClose;
  final ValueChanged<_ChoiceEntry> onChoose;
  final Widget Function(
    List<_ChoiceEntry> entries,
    int index, {
    FocusNode? node,
    bool open,
    required VoidCallback onOpen,
  })
  rowBuilder;
  final Widget Function(String label, Widget rows) frame;
  final bool nested;

  /// Whether a [nested] list opens with the focus on its first row, as the keys open it. The
  /// pointer lights none.
  final bool focusFirst;

  @override
  State<_PointerMenuPopup> createState() => _PointerMenuPopupState();
}

class _PointerMenuPopupState extends State<_PointerMenuPopup> {
  /// Has the focus while the row the keys have reached is not in the tree, so that the keys are
  /// still heard here.
  final FocusNode _fallback = FocusNode();
  final List<FocusNode> _nodes = [];
  final _rows = GlobalKey<ChoiceRowsState>();
  late final int _initial;

  /// The entry the keys have reached. Its row takes the focus once it is built, which is after
  /// the next key when they repeat fast.
  int? _current;
  bool _leaving = false;

  /// The anchors of the submenus, by row, and the row whose submenu is open.
  final _anchors = <int, MenuController>{};
  int? _open;
  bool _openOnFirst = false;
  var _submenu = GlobalKey<_PointerMenuPopupState>();

  /// The row the pointer is over; the one it came to while something else is to happen first, as
  /// [_resting] runs out; and where it came to that one.
  int? _over, _restingOn;
  Offset _cameTo = Offset.zero;
  Timer? _resting;

  bool get _hasSubmenus => widget.entries.any((entry) => entry.entries != null);

  @override
  void initState() {
    super.initState();
    _syncNodes();
    _initial = widget.nested
        ? 0
        : math.max(
            0,
            widget.entries.indexWhere(
              (entry) => entry.selected && !entry.disabled,
            ),
          );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _focusInitial();
    });
  }

  @override
  void didUpdateWidget(_PointerMenuPopup old) {
    super.didUpdateWidget(old);
    if (old.entries.length != widget.entries.length) _syncNodes();
    if (_open case final open?
        when open >= widget.entries.length || !widget.entries[open].opens) {
      // The app took it away, and its anchor went with it or closes here.
      _open = null;
      final anchor = _anchors[open];
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _open == null) anchor?.close();
      });
    }
  }

  void _syncNodes() {
    while (_nodes.length < widget.entries.length) {
      final index = _nodes.length, node = FocusNode();
      // The focus also moves by Tab or a screen reader.
      node.addListener(() {
        if (node.hasFocus) _current = index;
      });
      _nodes.add(node);
    }
    while (_nodes.length > widget.entries.length) {
      _nodes.removeLast().dispose();
    }
  }

  @override
  void activate() {
    super.activate();
    _leaving = false;
  }

  @override
  void deactivate() {
    _leaving = true;
    super.deactivate();
  }

  @override
  void dispose() {
    _resting?.cancel();
    _fallback.dispose();
    for (final node in _nodes) {
      node.dispose();
    }
    super.dispose();
  }

  List<int> get _enabledIndices => [
    for (var i = 0; i < widget.entries.length; i++)
      if (!widget.entries[i].disabled) i,
  ];

  void _focusIndex(int index) {
    _current = index;
    final built = _rows.currentState?.reveal(index) ?? false;
    (built ? _nodes[index] : _fallback).requestFocus();
  }

  void _rowBuilt(int index) {
    if (index == _current && _fallback.hasPrimaryFocus) {
      _nodes[index].requestFocus();
    }
  }

  void _rowGone(int index) {
    // Scrolled out of the tree. The focus would go to whichever row had it before.
    if (!_leaving && index < _nodes.length && _nodes[index].hasFocus) {
      _fallback.requestFocus();
    }
  }

  void _focusInitial() {
    final enabled = _enabledIndices;
    if (enabled.isEmpty || !widget.focusFirst) {
      _fallback.requestFocus();
      return;
    }
    _focusIndex(enabled.contains(_initial) ? _initial : enabled.first);
  }

  void _move(int delta) {
    final enabled = _enabledIndices;
    if (enabled.isEmpty) return;
    final current = enabled.indexOf(_current ?? -1);
    final next = current < 0
        ? (delta > 0 ? enabled.first : enabled.last)
        : enabled[(current + delta) % enabled.length];
    _focusIndex(next);
  }

  void _focusEdge(bool first) {
    final enabled = _enabledIndices;
    if (enabled.isEmpty) return;
    _focusIndex(first ? enabled.first : enabled.last);
  }

  void _activate() {
    if (_current case final index? when index < widget.entries.length) {
      final entry = widget.entries[index];
      if (!entry.disabled) widget.onChoose(entry);
    }
  }

  /// Opens the submenu of a row in place of the one that is open.
  void _openRow(int index, {required bool focusFirst}) {
    _stopResting();
    if (_open == index) {
      if (focusFirst) _submenu.currentState?._focusEdge(true);
      return;
    }
    _current = index;
    setState(() {
      _open = index;
      _openOnFirst = focusFirst;
      _submenu = GlobalKey();
    });
    _anchors[index]?.open();
  }

  /// Closes the submenu that is open, and those that opened from it.
  void _closeSubmenu() {
    _stopResting();
    final open = _open;
    if (open == null) return;
    _anchors[open]?.close();
    _focusIndex(open);
  }

  void _stopResting() {
    _resting?.cancel();
    _resting = null;
    _restingOn = null;
  }

  void _entered(int index, Offset at) {
    _stopResting();
    _over = index;
    final open = _open;
    if (open == index || (open == null && !widget.entries[index].opens)) return;
    _restingOn = index;
    _cameTo = at;
    _resting = Timer(open == null ? _hoverDelay : _restDelay, _rested);
  }

  void _exited(int index) {
    if (_over == index) _over = null;
    if (_restingOn == index) _stopResting();
  }

  /// The pointer crosses the rows between the one it opened a submenu from and that submenu
  /// without closing it, for as long as it keeps moving there.
  void _moved(Offset to) {
    if (_restingOn == null || _open == null) return;
    final submenu = _submenu.currentContext?.findRenderObject();
    if (submenu is! RenderBox || !submenu.hasSize) return;
    final rect = submenu.localToGlobal(Offset.zero) & submenu.size;
    if (_isToward(to, _cameTo, rect)) {
      _resting?.cancel();
      _resting = Timer(_restDelay, _rested);
    } else {
      _rested();
    }
  }

  void _rested() {
    final index = _restingOn;
    _stopResting();
    if (index == null || index >= widget.entries.length) return;
    if (widget.entries[index].opens) {
      _openRow(index, focusFirst: false);
    } else {
      _closeSubmenu();
    }
  }

  /// The keys that open and leave a submenu. Those of an open one come through here on their way
  /// up from it, and are not for the row it opened from.
  KeyEventResult _key(FocusNode _, KeyEvent event) {
    if (event is KeyUpEvent ||
        _open != null ||
        (!widget.nested && !_hasSubmenus)) {
      return KeyEventResult.ignored;
    }
    final ltr = Directionality.of(context) == TextDirection.ltr;
    final key = event.logicalKey, current = _current;
    final sideways =
        key == LogicalKeyboardKey.arrowRight ||
        key == LogicalKeyboardKey.arrowLeft;
    if (sideways && (key == LogicalKeyboardKey.arrowRight) != ltr) {
      if (widget.nested) widget.onClose();
      return KeyEventResult.handled;
    }
    if (current != null &&
        current < widget.entries.length &&
        widget.entries[current].opens &&
        (sideways ||
            key == LogicalKeyboardKey.enter ||
            key == LogicalKeyboardKey.numpadEnter ||
            key == LogicalKeyboardKey.space)) {
      _openRow(current, focusFirst: true);
      return KeyEventResult.handled;
    }
    if (!sideways) return KeyEventResult.ignored;
    // Into a submenu that the pointer opened.
    if (current == null) _focusEdge(true);
    return KeyEventResult.handled;
  }

  Widget _row(int i) {
    final entry = widget.entries[i];
    final row = widget.rowBuilder(
      widget.entries,
      i,
      node: _nodes[i],
      open: _open == i,
      // A press of the pointer lights no row of the submenu. Without one it is a screen reader's.
      onOpen: () => _openRow(i, focusFirst: _over != i),
    );
    if (!_hasSubmenus || entry.separator) return row;
    return MouseRegion(
      onEnter: (event) => _entered(i, event.position),
      onExit: (_) => _exited(i),
      child: entry.opens
          ? Stack(
              fit: StackFit.passthrough,
              // Beside the row and not around it: an anchor takes the arrow keys of what is in it.
              children: [
                Positioned.fill(child: _anchor(i, entry)),
                row,
              ],
            )
          : row,
    );
  }

  Widget _anchor(int i, _ChoiceEntry entry) => RawMenuAnchor(
    controller: _anchors[i] ??= MenuController(),
    onClose: () {
      if (mounted && _open == i) setState(() => _open = null);
    },
    overlayBuilder: (context, info) {
      final theme = AcmeTheme.of(context);
      return Positioned.fill(
        child: CustomSingleChildLayout(
          delegate: _BesideRow(
            row: info.anchorRect,
            width: theme.space.s16 * 3,
            inset: theme.space.s1 + theme.border.widthThin,
            direction: Directionality.of(context),
          ),
          // A part of every overlay this list is a part of, so that a press in it is outside none.
          child: OverlayRegion(
            outer: {...PressGroups.of(context), info.tapRegionGroupId}.toList(),
            child: _PointerMenuPopup(
              key: _submenu,
              entries: entry.entries ?? const [],
              label: entry.label,
              maxHeight: info.overlaySize.height,
              onClose: _closeSubmenu,
              onChoose: widget.onChoose,
              rowBuilder: widget.rowBuilder,
              frame: widget.frame,
              nested: true,
              focusFirst: _openOnFirst,
            ),
          ),
        ),
      );
    },
  );

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    Widget rows = widget.frame(
      widget.label,
      ChoiceRows(
        key: _rows,
        itemCount: widget.entries.length,
        itemBuilder: _row,
        minExtent: (i) => widget.entries[i].separator
            ? theme.border.widthThin
            : theme.sizes.listRowCompact,
        maxHeight: widget.maxHeight,
        initial: _initial,
        onBuilt: _rowBuilt,
        onGone: _rowGone,
      ),
    );
    if (_hasSubmenus) {
      rows = MouseRegion(
        onHover: (event) => _moved(event.position),
        child: rows,
      );
    }
    return CallbackShortcuts(
      bindings: {
        const SingleActivator(LogicalKeyboardKey.escape): widget.onClose,
        const SingleActivator(LogicalKeyboardKey.arrowDown): () => _move(1),
        const SingleActivator(LogicalKeyboardKey.arrowUp): () => _move(-1),
        const SingleActivator(LogicalKeyboardKey.home): () => _focusEdge(true),
        const SingleActivator(LogicalKeyboardKey.end): () => _focusEdge(false),
      },
      child: Actions(
        // A row that has the focus answers this itself.
        actions: {
          ActivateIntent: CallbackAction<ActivateIntent>(
            onInvoke: (_) {
              _activate();
              return null;
            },
          ),
        },
        child: Focus(
          focusNode: _fallback,
          autofocus: true,
          onKeyEvent: _key,
          child: Container(
            constraints: BoxConstraints(maxHeight: widget.maxHeight),
            decoration: BoxDecoration(
              color: c.menuBackground,
              border: Border.all(
                color: c.menuBorder,
                width: theme.border.widthThin,
              ),
              borderRadius: BorderRadius.circular(theme.radius.md),
              boxShadow: [theme.shadow.overlay.toBoxShadow()],
            ),
            padding: EdgeInsets.all(theme.space.s1),
            child: rows,
          ),
        ),
      ),
    );
  }
}

/// A field for choosing one option from a long list by typing part of its name. What is typed
/// narrows the options to those whose label holds it, those that start with it first, as on the
/// web.
///
/// With a pointer it is a text field: the matches open under it as you type, the first one
/// highlighted, and the arrow keys move the highlight while the focus stays in the field. Enter
/// or a press on an option calls [onChanged] and puts its label in the field; Escape closes the
/// list, and leaving the field puts back the chosen option's label. On touch it looks like a
/// [Select]: tapping it opens a [BottomSheet] titled with [label], with a search field that takes
/// the focus over the options. When nothing matches, the list says so: [emptyLabel], or the
/// `noMatches` of the closest [Labels].
///
/// An app that searches by itself, such as on a server, turns [filter] off: the list then shows
/// [options] as they are given, [onQueryChanged] tells what is typed, and an option that was
/// chosen from an earlier answer keeps its name in the field.
class Combobox<T> extends StatefulWidget {
  const Combobox({
    super.key,
    required this.label,
    required this.options,
    this.value,
    required this.onChanged,
    this.placeholder,
    this.description,
    this.error,
    this.emptyLabel,
    this.disabled = false,
    this.clearable = false,
    this.onClear,
    this.filter = true,
    this.loading = false,
    this.onQueryChanged,
    this.onCreate,
    this.defaultOpen = false,
  }) : values = null,
       onValuesChanged = null;

  /// A combobox of several: any number of its options can be chosen and shown as removable tags.
  /// Tapping an option in the list toggles it in the options' order and leaves the list open.
  const Combobox.multiple({
    super.key,
    required this.label,
    required this.options,
    required Set<T> this.values,
    required ValueChanged<Set<T>> this.onValuesChanged,
    this.placeholder,
    this.description,
    this.error,
    this.emptyLabel,
    this.disabled = false,
    this.clearable = false,
    this.onClear,
    this.filter = true,
    this.loading = false,
    this.onQueryChanged,
    this.onCreate,
    this.defaultOpen = false,
  }) : value = null,
       onChanged = _ignore;

  static void _ignore(Object? _) {}

  final String label;
  final List<SelectOption<T>> options;
  final T? value;
  final ValueChanged<T> onChanged;

  /// The chosen values of a combobox made with [Combobox.multiple], and null otherwise.
  final Set<T>? values;

  /// Called with the chosen values of a combobox made with [Combobox.multiple], in the options'
  /// order.
  final ValueChanged<Set<T>>? onValuesChanged;
  final String? placeholder, description, error, emptyLabel;
  final bool disabled, defaultOpen;

  /// Shows a control in the field that takes the choice away, while there is one. It calls [onClear];
  /// the field shows what the app then gives it.
  final bool clearable;

  /// Called when the person takes the choice away with the control of [clearable], after
  /// [onValuesChanged] with none where there are several.
  final VoidCallback? onClear;

  /// Whether the options are narrowed to what is typed. False shows them as they are given, for an
  /// app that searches by itself. It then also gives the values of [onValuesChanged] in the order
  /// they were chosen: the options they are among are no longer all there.
  final bool filter;

  /// While the app gets the options: an empty list says so, in place of saying that nothing
  /// matches. Options that are already listed stay until others come.
  final bool loading;

  /// Called with what is typed, once each time it changes, and with '' as the list closes.
  final ValueChanged<String>? onQueryChanged;

  /// Called with what was typed when the person chooses to create an option of it. With it, a row
  /// after the matches offers that while no option has that name. The app adds the option and
  /// chooses it.
  final ValueChanged<String>? onCreate;
  @override
  State<Combobox<T>> createState() => _ComboboxState<T>();
}

/// The options whose label holds [query], in their own order, those whose label starts with it
/// first. With nothing typed, every option. The same as the web's (`matchOptions`).
@visibleForTesting
List<SelectOption<T>> matchOptions<T>(
  List<SelectOption<T>> options,
  String query,
) {
  final wanted = foldText(query);
  if (wanted.isEmpty) return options;
  final starting = <SelectOption<T>>[], holding = <SelectOption<T>>[];
  for (final option in options) {
    final label = foldText(option.label);
    if (label.startsWith(wanted)) {
      starting.add(option);
    } else if (label.contains(wanted)) {
      holding.add(option);
    }
  }
  return [...starting, ...holding];
}

/// The row of a [Combobox] that creates an option of what is typed.
class _NewOption<T> implements SelectOption<T> {
  const _NewOption(this.name, this.label);

  /// What was typed, without the spaces around it.
  final String name;
  @override
  final String label;
  @override
  T get value =>
      throw StateError('an option that is not made yet has no value');
  @override
  String? get description => null;
  @override
  bool get disabled => false;
  @override
  String? get group => null;
}

class _ComboboxState<T> extends State<Combobox<T>> {
  final _link = LayerLink();
  final _overlay = OverlayPortalController();
  final _tapGroup = Object();
  bool _sheet = false;
  bool _typing = false;
  String _text = '';

  /// What the options are narrowed to. It is '' once the list closes, though what was typed can
  /// still be in the field.
  String _query = '';

  /// The query the app was told last.
  String _told = '';

  /// What the chosen options were, for an app that lists only the answers to a search.
  final _known = <T, SelectOption<T>>{};
  final _focus = FocusNode();
  int? _highlighted;
  double _width = 0;

  /// The open list with a pointer. What is typed gets a list of its own, at its top.
  var _rows = GlobalKey<ChoiceRowsState>();

  bool get _pointer => AcmeTheme.of(context).input == Input.pointer;
  bool get _multiple => widget.values != null;
  bool _isChosen(T optionValue) => _multiple
      ? widget.values!.contains(optionValue)
      : optionValue == widget.value;
  bool get _clears =>
      widget.clearable &&
      !widget.disabled &&
      (widget.values?.isNotEmpty ?? widget.value != null);

  /// The chosen options, in the options' order. An app that searches by itself may no longer list
  /// them: they are then what they were, in the order they were chosen, and one that was never
  /// listed is named by its value.
  List<SelectOption<T>> get _chosenOptions {
    if (widget.filter) {
      return [
        for (final option in widget.options)
          if (_isChosen(option.value)) option,
      ];
    }
    return [
      for (final value in widget.values ?? {?widget.value})
        _known[value] ?? SelectOption(value: value, label: '$value'),
    ];
  }

  String get _chosenLabel => _multiple
      ? _chosenOptions.map((option) => option.label).join(', ')
      : _chosenOptions.firstOrNull?.label ?? '';
  List<SelectOption<T>> get _shown => _listed(widget);
  List<SelectOption<T>> _listed(Combobox<T> of) {
    final listed = listedOptions(
      of.filter ? matchOptions(of.options, _query) : of.options,
    );
    // Not while the options are on their way: the one that is typed may be among them.
    if (of.onCreate == null || of.loading) return listed;
    final wanted = foldText(_query);
    bool named(SelectOption<T> option) => foldText(option.label) == wanted;
    if (wanted.isEmpty || listed.any(named)) return listed;
    // An app that searches by itself may not list the one that is chosen.
    if (!of.filter && _chosenOptions.any(named)) return listed;
    final name = _query.trim();
    return [
      ...listed,
      _NewOption(name, Labels.of(context).formatCreateOption(name)),
    ];
  }

  void _remember() {
    for (final option in widget.options) {
      if (_isChosen(option.value)) _known[option.value] = option;
    }
  }

  void _tell(String query) {
    if (query == _told) return;
    _told = query;
    widget.onQueryChanged?.call(query);
  }

  /// The row Enter chooses: the one the keys reached, or the first match while typing.
  int? get _active {
    final shown = _shown;
    if (_highlighted case final index?
        when index < shown.length && !shown[index].disabled) {
      return index;
    }
    if (!_typing || !_overlay.isShowing) return null;
    final first = shown.indexWhere((option) => !option.disabled);
    return first < 0 ? null : first;
  }

  @override
  void initState() {
    super.initState();
    _remember();
    _text = _multiple ? '' : _chosenLabel;
    if (widget.defaultOpen && !widget.disabled) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _open();
      });
    }
  }

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(Combobox<T> old) {
    super.didUpdateWidget(old);
    _remember();
    if (_highlighted case final index?) {
      // The app may have other options now: the highlight stays on its own while it is there.
      final before = _listed(old);
      final was = index < before.length ? before[index] : null;
      final now = _shown.indexWhere(
        (option) => option is _NewOption<T> || was is _NewOption<T>
            ? option is _NewOption<T> && was is _NewOption<T>
            : option.value == was?.value,
      );
      _highlighted = now < 0 ? null : now;
    }
    if (!widget.filter && _typing && _overlay.isShowing) {
      // An answer to what was typed, whose first option Enter now chooses.
      final before = [for (final option in old.options) option.value];
      final now = [for (final option in widget.options) option.value];
      if (_highlighted == null && !listEquals(before, now)) _revealActive();
    }
    if (widget.disabled && !old.disabled) {
      _sheet = false;
      _highlighted = null;
      _query = '';
      _typing = false;
      _text = _multiple ? '' : _chosenLabel;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted || !widget.disabled) return;
        if (_overlay.isShowing) {
          _overlay.hide();
          setState(() {});
        }
        _tell('');
      });
    } else if (!_typing) {
      _text = _multiple ? '' : _chosenLabel;
    }
  }

  void _open() {
    if (widget.disabled) return;
    if (_pointer) {
      _overlay.show();
      setState(() {});
    } else {
      setState(() => _sheet = true);
    }
  }

  void _close() {
    if (_overlay.isShowing) _overlay.hide();
    setState(() {
      _sheet = false;
      _highlighted = null;
      // The list opens on every option again.
      _query = '';
    });
    _tell('');
  }

  void _restore() {
    _close();
    setState(() {
      _typing = false;
      _text = _multiple ? '' : _chosenLabel;
    });
  }

  void _create(String name) {
    widget.onCreate?.call(name);
    if (!_multiple) {
      _restore();
      return;
    }
    // The list stays, on every option.
    setState(() {
      _text = '';
      _query = '';
      _typing = false;
      _highlighted = null;
      _rows = GlobalKey();
    });
    _tell('');
  }

  void _choose(SelectOption<T> option) {
    if (option.disabled) return;
    if (option is _NewOption<T>) {
      _create(option.name);
      return;
    }
    // The app may answer the choice and the emptied field at once, and list others.
    _known[option.value] = option;
    if (_multiple) {
      _toggle(option);
      return;
    }
    widget.onChanged(option.value);
    _close();
    setState(() {
      _typing = false;
      _text = option.label;
    });
  }

  void _remove(SelectOption<T> option) {
    if (widget.disabled || !_multiple) return;
    _toggle(option);
  }

  void _toggle(SelectOption<T> option) {
    final values = widget.values!;
    widget.onValuesChanged?.call(
      widget.filter
          ? toggledValues(widget.options, values, option.value)
          : values.contains(option.value)
          ? values.difference({option.value})
          : values.union({option.value}),
    );
  }

  void _clear() {
    _restore();
    returnToField(_focus);
    if (_multiple) widget.onValuesChanged?.call({});
    widget.onClear?.call();
  }

  /// The field's icon, with the control that takes the choice away before it.
  Widget _trailing(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final icon = ExcludeSemantics(
      child: Icon(
        IconName.chevronsUpDown,
        size: IconSize.sm,
        color: theme.colors.fieldPlaceholder,
      ),
    );
    if (!_clears) return icon;
    return Row(
      mainAxisSize: MainAxisSize.min,
      spacing: theme.space.s2,
      children: [
        // A part of the field: a mouse that goes down on it leaves the focus there.
        TextFieldTapRegion(
          child: ClearControl(label: widget.label, onPressed: _clear),
        ),
        icon,
      ],
    );
  }

  Widget _tag(BuildContext context, SelectOption<T> option) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final labels = Labels.of(context);
    final fg = widget.disabled ? c.chipDisabledText : c.chipText;
    final bg = widget.disabled ? c.chipDisabledBackground : c.chipBackground;
    final corner = BorderRadius.circular(theme.radius.full);
    return DecoratedBox(
      decoration: BoxDecoration(color: bg, borderRadius: corner),
      child: Padding(
        padding: EdgeInsetsDirectional.only(
          start: _pointer ? theme.space.s2 : theme.space.s3,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Flexible(
              child: Text(
                option.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.text(theme.typography.footnote, fg),
              ),
            ),
            Semantics(
              button: true,
              enabled: !widget.disabled,
              label: labels.formatRemoveItem(option.label),
              child: Pressable(
                onPressed: widget.disabled ? null : () => _remove(option),
                alignment: AlignmentDirectional.center,
                radius: corner,
                builder: (pressed, hovered) => Container(
                  padding: EdgeInsets.all(
                    _pointer ? theme.space.s0_5 : theme.space.s1,
                  ),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: pressed
                        ? c.chipBackgroundPressed
                        : hovered
                        ? c.chipBackgroundHover
                        : null,
                  ),
                  child: ExcludeSemantics(
                    child: Icon(IconName.x, size: IconSize.xs, color: fg),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _move(int step) {
    if (!_overlay.isShowing) {
      _open();
      return;
    }
    final shown = _shown;
    final enabled = [
      for (var i = 0; i < shown.length; i++)
        if (!shown[i].disabled) i,
    ];
    if (enabled.isEmpty) return;
    final current = enabled.indexOf(_active ?? -1);
    final next = current < 0
        ? (step > 0 ? enabled.first : enabled.last)
        : enabled[(current + step) % enabled.length];
    setState(() => _highlighted = next);
    _rows.currentState?.reveal(next);
  }

  void _typed(String text) {
    setState(() {
      _text = text;
      _query = text;
      _typing = true;
      _highlighted = null;
      _rows = GlobalKey();
    });
    if (!_overlay.isShowing) _open();
    _tell(text);
    _revealActive();
  }

  void _searched(String text) {
    setState(() => _query = text);
    _tell(text);
  }

  // The first match that can be chosen may be under many that cannot.
  void _revealActive() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (_active case final index?) _rows.currentState?.reveal(index);
    });
  }

  /// With a pointer, [maxHeight] is that of the list, which scrolls by itself.
  Widget _list(BuildContext context, {int? highlighted, double? maxHeight}) {
    final theme = AcmeTheme.of(context);
    final shown = _shown;
    if (shown.isEmpty) {
      return Semantics(
        liveRegion: true,
        child: Padding(
          padding: EdgeInsets.symmetric(
            horizontal: theme.space.s3,
            vertical: theme.space.s2,
          ),
          child: Text(
            widget.loading
                ? Labels.of(context).stateLoading
                : widget.emptyLabel ?? Labels.of(context).noMatches,
            style: theme.text(
              theme.typography.detail,
              theme.colors.textSecondary,
            ),
          ),
        ),
      );
    }
    Widget buildOption(int i) => _inGroup(
      theme,
      (index) => shown[index].group,
      i,
      _ChoiceRow(
        label: shown[i].label,
        description: shown[i].description,
        radio: !_multiple,
        // The row that creates an option is none to check.
        checkbox: _multiple && shown[i] is! _NewOption<T>,
        selected: shown[i] is! _NewOption<T> && _isChosen(shown[i].value),
        highlighted: i == highlighted,
        onPressed: shown[i].disabled ? null : () => _choose(shown[i]),
      ),
    );
    return Semantics(
      container: true,
      role: SemanticsRole.menu,
      label: widget.label,
      explicitChildNodes: true,
      child: maxHeight != null
          ? ChoiceRows(
              key: _rows,
              itemCount: shown.length,
              itemBuilder: buildOption,
              minExtent: (_) => theme.sizes.listRowCompact,
              maxHeight: maxHeight,
            )
          : shown.length >= lazyRowsFrom
          ? ListView.builder(
              // The sheet keeps clear of the screen's edges itself.
              padding: EdgeInsets.zero,
              itemCount: shown.length,
              itemBuilder: (_, i) => buildOption(i),
            )
          : Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [for (var i = 0; i < shown.length; i++) buildOption(i)],
            ),
    );
  }

  Widget _touchMultipleField(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final chosen = _chosenOptions;
    return FieldFrame(
      label: widget.label,
      description: widget.description,
      error: widget.error,
      child: Semantics(
        container: true,
        explicitChildNodes: true,
        label: widget.label,
        value: chosen.isEmpty ? widget.placeholder : _chosenLabel,
        hint: widget.error ?? widget.description,
        expanded: _sheet,
        enabled: !widget.disabled,
        child: Pressable(
          focusNode: _focus,
          onPressed: widget.disabled ? null : _open,
          radius: BorderRadius.circular(theme.radius.md),
          builder: (_, _) => FieldBox(
            disabled: widget.disabled,
            invalid: widget.error != null,
            focused: _sheet,
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: theme.space.s1),
              child: Row(
                spacing: theme.space.s2,
                children: [
                  Expanded(
                    child: chosen.isEmpty
                        ? ExcludeSemantics(
                            child: Text(
                              widget.placeholder ?? '',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: theme.text(
                                theme.typography.body,
                                widget.disabled
                                    ? c.textDisabled
                                    : c.fieldPlaceholder,
                              ),
                            ),
                          )
                        : Wrap(
                            spacing: theme.space.s1_5,
                            runSpacing: theme.space.s1_5,
                            children: [
                              for (final option in chosen)
                                _tag(context, option),
                            ],
                          ),
                  ),
                  _trailing(context),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    if (!_pointer) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_multiple)
            _touchMultipleField(context)
          else
            ChoiceField(
              label: widget.label,
              value: widget.value == null ? null : _chosenLabel,
              placeholder: widget.placeholder,
              description: widget.description,
              error: widget.error,
              icon: IconName.chevronsUpDown,
              open: _sheet,
              disabled: widget.disabled,
              onClear: _clears ? () => widget.onClear?.call() : null,
              onPressed: _open,
            ),
          BottomSheet(
            open: _sheet && !widget.disabled,
            title: widget.label,
            tall: _shown.length >= lazyRowsFrom,
            onClose: _close,
            child: _sheet && !widget.disabled
                ? Column(
                    mainAxisSize: _shown.length >= lazyRowsFrom
                        ? MainAxisSize.max
                        : MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: theme.space.s3,
                    children: [
                      FieldInput(
                        label: widget.label,
                        value: _query,
                        onChanged: _searched,
                        onSubmit: (_) {
                          final first = _shown.where(
                            (option) => !option.disabled,
                          );
                          if (first.isNotEmpty) _choose(first.first);
                        },
                        placeholder: widget.placeholder,
                        search: true,
                        rows: 1,
                        disabled: false,
                        // Not for an image of it: there is no keyboard to bring up.
                        autofocus: !widget.defaultOpen,
                        leading: const Icon(IconName.search, size: IconSize.sm),
                      ),
                      if (_shown.length >= lazyRowsFrom)
                        Expanded(child: _list(context))
                      else
                        _list(context),
                    ],
                  )
                : const SizedBox.shrink(),
          ),
        ],
      );
    }
    final showing = _overlay.isShowing;
    final maxHeight = theme.sizes.listRowCompact * 8 + theme.space.s2;
    final chosen = _multiple ? _chosenOptions : null;
    final around = PressGroups.of(context);
    return TapRegion(
      groupId: _tapGroup,
      onTapOutside: (_) {
        if (_overlay.isShowing) _close();
      },
      child: FieldFrame(
        label: widget.label,
        description: widget.description,
        error: widget.error,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: theme.space.s1_5,
          children: [
            if (chosen != null && chosen.isNotEmpty)
              Wrap(
                spacing: theme.space.s1_5,
                runSpacing: theme.space.s1_5,
                children: [for (final option in chosen) _tag(context, option)],
              ),
            LayoutBuilder(
              builder: (context, constraints) {
                _width = constraints.maxWidth;
                return CompositedTransformTarget(
                  link: _link,
                  child: OverlayPortal(
                    controller: _overlay,
                    overlayChildBuilder: (context) =>
                        CompositedTransformFollower(
                          link: _link,
                          targetAnchor: Alignment.bottomLeft,
                          offset: Offset(0, theme.space.s1),
                          showWhenUnlinked: false,
                          child: Align(
                            alignment: AlignmentDirectional.topStart,
                            // A press here is one in the field, which would otherwise lose the
                            // focus as a mouse goes down and close the list before it comes up.
                            child: TextFieldTapRegion(
                              child: OverlayRegion(
                                outer: around,
                                group: _tapGroup,
                                child: Container(
                                  width: _width,
                                  constraints: BoxConstraints(
                                    maxHeight: maxHeight,
                                  ),
                                  decoration: BoxDecoration(
                                    color: c.menuBackground,
                                    border: Border.all(
                                      color: c.menuBorder,
                                      width: theme.border.widthThin,
                                    ),
                                    borderRadius: BorderRadius.circular(
                                      theme.radius.md,
                                    ),
                                    boxShadow: [
                                      theme.shadow.overlay.toBoxShadow(),
                                    ],
                                  ),
                                  padding: EdgeInsets.all(theme.space.s1),
                                  child: _list(
                                    context,
                                    highlighted: _active,
                                    maxHeight: maxHeight,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                    child: CallbackShortcuts(
                      bindings: {
                        const SingleActivator(
                          LogicalKeyboardKey.arrowDown,
                        ): () =>
                            _move(1),
                        const SingleActivator(LogicalKeyboardKey.arrowUp): () =>
                            _move(-1),
                        // With the list closed it is for what is around the field, as a Dialog.
                        if (showing)
                          const SingleActivator(LogicalKeyboardKey.escape):
                              _close,
                      },
                      child: Semantics(
                        expanded: showing,
                        value: _chosenLabel.isEmpty ? null : _chosenLabel,
                        child: FieldInput(
                          label: widget.label,
                          value: _text,
                          onChanged: _typed,
                          onSubmit: (_) {
                            if (_active case final index?) {
                              _choose(_shown[index]);
                            }
                          },
                          // Losing it would close the list of several.
                          keepsFocus: true,
                          focusNode: _focus,
                          onFocusChanged: (focused) {
                            if (!focused) _restore();
                          },
                          placeholder: widget.placeholder,
                          error: widget.error,
                          description: widget.description,
                          rows: 1,
                          disabled: widget.disabled,
                          trailing: _trailing(context),
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}
