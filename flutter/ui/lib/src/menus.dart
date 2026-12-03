import 'dart:ui' show SemanticsRole;
import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide Icon;

import 'fields.dart';
import 'icon.dart';
import 'modals.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';
import 'tokens/types.dart';

enum MenuAlign { start, end }

class MenuItem {
  const MenuItem({
    required String this.label,
    required this.onSelected,
    this.icon,
    this.danger = false,
    this.disabled = false,
    this.selected = false,
  });
  const MenuItem.separator()
    : label = null,
      onSelected = null,
      icon = null,
      danger = false,
      disabled = true,
      selected = false;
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
  });
  final T value;
  final String label;
  final String? description;
  final bool disabled;
}

class Menu extends StatelessWidget {
  const Menu({
    super.key,
    required this.label,
    required this.trigger,
    required this.items,
    this.align = MenuAlign.start,
    this.defaultOpen = false,
  });
  final String label;
  final Widget Function(VoidCallback show) trigger;
  final List<MenuItem> items;
  final MenuAlign align;
  final bool defaultOpen;
  @override
  Widget build(BuildContext context) => _Choices(
    label: label,
    defaultOpen: defaultOpen,
    align: align,
    trigger: (open, show) => Semantics(expanded: open, child: trigger(show)),
    entries: [
      for (final item in items)
        if (item.label case final name?)
          _ChoiceEntry(
            label: name,
            icon: item.icon,
            selected: item.selected,
            danger: item.danger,
            disabled: item.disabled,
            onSelected: item.onSelected,
          )
        else
          const _ChoiceEntry.separator(),
    ],
  );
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

  bool _chosen(T option) => values?.contains(option) ?? option == value;

  @override
  Widget build(BuildContext context) => _Choices(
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
      onPressed: show,
    ),
    entries: [
      for (final item in options)
        _ChoiceEntry(
          label: item.label,
          description: item.description,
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

class ChoiceField extends StatelessWidget {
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
    required this.onPressed,
  });
  final String label;
  final String? value, placeholder, description, error;
  final IconName icon;
  final bool open, disabled;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    return FieldFrame(
      label: label,
      description: description,
      error: error,
      child: Semantics(
        label: label,
        value: value ?? placeholder,
        hint: error ?? description,
        expanded: open,
        enabled: !disabled,
        button: true,
        child: Pressable(
          onPressed: disabled ? null : onPressed,
          radius: BorderRadius.circular(theme.radius.md),
          builder: (_, _) => FieldBox(
            disabled: disabled,
            invalid: error != null,
            focused: open,
            child: ExcludeSemantics(
              child: Row(
                spacing: theme.space.s2,
                children: [
                  Expanded(
                    child: Text(
                      value ?? placeholder ?? '',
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
                  Icon(icon, size: IconSize.sm, color: c.fieldPlaceholder),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ChoiceEntry {
  const _ChoiceEntry({
    required this.label,
    required this.onSelected,
    this.description,
    this.icon,
    this.danger = false,
    this.selected = false,
    this.radio = false,
    this.checkbox = false,
    this.disabled = false,
  }) : separator = false;
  const _ChoiceEntry.separator()
    : separator = true,
      label = '',
      description = null,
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
  final String? description;
  final IconName? icon;
  final VoidCallback? onSelected;
}

class _ChoiceRow extends StatelessWidget {
  const _ChoiceRow({
    required this.label,
    this.description,
    this.icon,
    this.danger = false,
    this.selected = false,
    this.radio = false,
    this.checkbox = false,
    this.focusNode,
    required this.onPressed,
  });
  final String label;
  final String? description;
  final IconName? icon;
  final bool danger, selected, radio, checkbox;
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
      role: checkbox
          ? SemanticsRole.menuItemCheckbox
          : radio
          ? SemanticsRole.menuItemRadio
          : SemanticsRole.menuItem,
      checked: radio || checkbox ? selected : null,
      enabled: !disabled,
      selected: !radio && !checkbox && selected ? true : null,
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
            color: pressed || hovered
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
              if (selected)
                Icon(
                  IconName.check,
                  color: disabled ? c.menuTextDisabled : c.menuIcon,
                  size: IconSize.sm,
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
  });
  final String label;
  final bool defaultOpen, disabled, matchWidth;
  final MenuAlign align;
  final Widget Function(bool open, VoidCallback show) trigger;
  final List<_ChoiceEntry> entries;
  @override
  State<_Choices> createState() => _ChoicesState();
}

class _ChoicesState extends State<_Choices> {
  final _controller = MenuController();
  bool _sheet = false;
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

  void _show() {
    if (widget.disabled) return;
    if (_pointer) {
      _controller.open();
    } else {
      setState(() => _sheet = true);
    }
  }

  void _close() {
    if (_controller.isOpen) _controller.close();
    if (_sheet) setState(() => _sheet = false);
  }

  Widget _items(BuildContext context, [List<FocusNode>? nodes]) {
    final theme = AcmeTheme.of(context);
    return Semantics(
      container: true,
      role: SemanticsRole.menu,
      label: widget.label,
      explicitChildNodes: true,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (var i = 0; i < widget.entries.length; i++)
            if (widget.entries[i].separator)
              ColoredBox(
                color: theme.colors.menuBorder,
                child: SizedBox(height: theme.border.widthThin),
              )
            else
              _ChoiceRow(
                label: widget.entries[i].label,
                description: widget.entries[i].description,
                icon: widget.entries[i].icon,
                selected: widget.entries[i].selected,
                danger: widget.entries[i].danger,
                radio: widget.entries[i].radio,
                checkbox: widget.entries[i].checkbox,
                focusNode: nodes?[i],
                onPressed: widget.entries[i].disabled
                    ? null
                    : () {
                        // Several are chosen one after another, so the list stays open.
                        if (!widget.entries[i].checkbox) _close();
                        widget.entries[i].onSelected?.call();
                      },
              ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!_pointer) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          widget.trigger(_sheet, _show),
          BottomSheet(
            open: _sheet && !widget.disabled,
            title: widget.label,
            onClose: _close,
            child: _items(context),
          ),
        ],
      );
    }
    final theme = AcmeTheme.of(context);
    return RawMenuAnchor(
      controller: _controller,
      onOpen: () => setState(() {}),
      onClose: () => setState(() {}),
      builder: (_, controller, _) => widget.trigger(controller.isOpen, _show),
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
          child: TapRegion(
            groupId: info.tapRegionGroupId,
            child: _PointerMenuPopup(
              entries: widget.entries,
              maxHeight: math.max(0, up ? above : below),
              onClose: _close,
              builder: (context, nodes) => _items(context, nodes),
            ),
          ),
        );
      },
    );
  }
}

class _PointerMenuPopup extends StatefulWidget {
  const _PointerMenuPopup({
    required this.entries,
    required this.maxHeight,
    required this.onClose,
    required this.builder,
  });
  final List<_ChoiceEntry> entries;
  final double maxHeight;
  final VoidCallback onClose;
  final Widget Function(BuildContext context, List<FocusNode> nodes) builder;

  @override
  State<_PointerMenuPopup> createState() => _PointerMenuPopupState();
}

class _PointerMenuPopupState extends State<_PointerMenuPopup> {
  final FocusNode _fallback = FocusNode();
  final List<FocusNode> _nodes = [];

  @override
  void initState() {
    super.initState();
    _syncNodes();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _focusInitial();
    });
  }

  @override
  void didUpdateWidget(_PointerMenuPopup old) {
    super.didUpdateWidget(old);
    if (old.entries.length != widget.entries.length) _syncNodes();
  }

  void _syncNodes() {
    while (_nodes.length < widget.entries.length) {
      _nodes.add(FocusNode());
    }
    while (_nodes.length > widget.entries.length) {
      _nodes.removeLast().dispose();
    }
  }

  @override
  void dispose() {
    _fallback.dispose();
    for (final node in _nodes) {
      node.dispose();
    }
    super.dispose();
  }

  List<int> get _enabledIndices => [
    for (var i = 0; i < widget.entries.length; i++)
      if (!widget.entries[i].separator && !widget.entries[i].disabled) i,
  ];

  void _focusIndex(int index) {
    final node = _nodes[index];
    node.requestFocus();
    if (node.context case final ctx?) {
      Scrollable.ensureVisible(ctx);
    }
  }

  void _focusInitial() {
    final enabled = _enabledIndices;
    if (enabled.isEmpty) {
      _fallback.requestFocus();
      return;
    }
    final selected = enabled.where((i) => widget.entries[i].selected);
    _focusIndex(selected.isNotEmpty ? selected.first : enabled.first);
  }

  void _move(int delta) {
    final enabled = _enabledIndices;
    if (enabled.isEmpty) return;
    final current = enabled.indexWhere((i) => _nodes[i].hasFocus);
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

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    return CallbackShortcuts(
      bindings: {
        const SingleActivator(LogicalKeyboardKey.escape): widget.onClose,
        const SingleActivator(LogicalKeyboardKey.arrowDown): () => _move(1),
        const SingleActivator(LogicalKeyboardKey.arrowUp): () => _move(-1),
        const SingleActivator(LogicalKeyboardKey.home): () => _focusEdge(true),
        const SingleActivator(LogicalKeyboardKey.end): () => _focusEdge(false),
      },
      child: Focus(
        focusNode: _fallback,
        autofocus: true,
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
          child: SingleChildScrollView(child: widget.builder(context, _nodes)),
        ),
      ),
    );
  }
}
