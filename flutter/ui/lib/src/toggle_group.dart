import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart' show ControlSize;
import 'defaults.dart';
import 'icon.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

class ToggleGroupOption<T> {
  const ToggleGroupOption({
    required this.value,
    required this.label,
    this.icon,
    this.iconOnly = false,
    this.disabled = false,
  });

  final T value;
  final String label;
  final IconName? icon;
  final bool iconOnly;
  final bool disabled;
}

/// A group of related toggle buttons with roving keyboard focus.
class ToggleGroup<T> extends StatefulWidget {
  const ToggleGroup({
    super.key,
    required this.label,
    required this.options,
    required this.values,
    this.onChanged,
    this.multiple = false,
    this.size,
    this.disabled = false,
  });

  final String label;
  final List<ToggleGroupOption<T>> options;
  final List<T> values;
  final ValueChanged<List<T>>? onChanged;
  final bool multiple;

  /// Without one, it is the closest [Defaults]' or `md`.
  final ControlSize? size;
  final bool disabled;

  @override
  State<ToggleGroup<T>> createState() => _ToggleGroupState<T>();
}

class _ToggleGroupState<T> extends State<ToggleGroup<T>> {
  final List<FocusNode> _nodes = [];
  bool _syncScheduled = false;

  @override
  void initState() {
    super.initState();
    _syncNodes();
  }

  @override
  void didUpdateWidget(ToggleGroup<T> old) {
    super.didUpdateWidget(old);
    if (old.options.length != widget.options.length) {
      _syncNodes();
    } else {
      _syncTraversal();
    }
  }

  void _syncNodes() {
    while (_nodes.length < widget.options.length) {
      _nodes.add(FocusNode()..addListener(_scheduleSyncTraversal));
    }
    while (_nodes.length > widget.options.length) {
      _nodes.removeLast()
        ..removeListener(_scheduleSyncTraversal)
        ..dispose();
    }
    _syncTraversal();
  }

  // Defer skipTraversal writes out of FocusManager's listener notification pass.
  void _scheduleSyncTraversal() {
    if (_syncScheduled) return;
    _syncScheduled = true;
    scheduleMicrotask(() {
      _syncScheduled = false;
      if (mounted) _syncTraversal();
    });
  }

  void _syncTraversal({int? focusedIndex}) {
    final enabled = _enabledIndices;
    int? tabStop;
    if (enabled.isNotEmpty) {
      if (focusedIndex != null && enabled.contains(focusedIndex)) {
        tabStop = focusedIndex;
      } else {
        final focused = enabled.indexWhere((i) => _nodes[i].hasFocus);
        if (focused >= 0) {
          tabStop = enabled[focused];
        } else {
          final selected = enabled.indexWhere(
            (i) => widget.values.contains(widget.options[i].value),
          );
          tabStop = selected >= 0 ? enabled[selected] : enabled.first;
        }
      }
    }
    // Keep only one button in the Tab order so arrow keys own intra-group focus.
    for (var i = 0; i < _nodes.length; i++) {
      final shouldSkip = i != tabStop;
      if (_nodes[i].skipTraversal != shouldSkip) {
        _nodes[i].skipTraversal = shouldSkip;
      }
    }
  }

  @override
  void dispose() {
    for (final node in _nodes) {
      node
        ..removeListener(_scheduleSyncTraversal)
        ..dispose();
    }
    super.dispose();
  }

  List<int> get _enabledIndices => [
    for (var i = 0; i < widget.options.length; i++)
      if (!widget.disabled && !widget.options[i].disabled) i,
  ];

  void _focusIndex(int index) {
    _syncTraversal(focusedIndex: index);
    final node = _nodes[index];
    node.requestFocus();
    if (node.context case final ctx?) {
      Scrollable.ensureVisible(ctx);
    }
  }

  void _moveFocus(int delta) {
    final enabled = _enabledIndices;
    if (enabled.isEmpty) return;
    final focused = enabled.indexWhere((i) => _nodes[i].hasFocus);
    final next = focused < 0
        ? (delta > 0 ? enabled.first : enabled.last)
        : enabled[(focused + delta) % enabled.length];
    _focusIndex(next);
  }

  void _focusEdge(bool first) {
    final enabled = _enabledIndices;
    if (enabled.isEmpty) return;
    _focusIndex(first ? enabled.first : enabled.last);
  }

  void _toggle(ToggleGroupOption<T> option) {
    if (widget.disabled || option.disabled) return;
    final report = widget.onChanged;
    if (report == null) return;
    final selected = widget.values.contains(option.value);
    if (!widget.multiple) {
      report(selected ? <T>[] : <T>[option.value]);
      return;
    }
    final nextSet = widget.values.toSet();
    if (selected) {
      nextSet.remove(option.value);
    } else {
      nextSet.add(option.value);
    }
    final seen = <T>{};
    report([
      for (final item in widget.options)
        if (nextSet.contains(item.value) && seen.add(item.value)) item.value,
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final resolvedSize =
        widget.size ?? Defaults.of(context).toggleGroup.size ?? ControlSize.md;
    final height = switch (resolvedSize) {
      ControlSize.sm => theme.sizes.controlSm,
      ControlSize.md => theme.sizes.controlMd,
      ControlSize.lg => theme.sizes.controlLg,
    };
    final padding = switch (resolvedSize) {
      ControlSize.sm => theme.space.s3,
      ControlSize.md => theme.space.s3,
      ControlSize.lg => theme.space.s4,
    };
    final iconSize = resolvedSize == ControlSize.lg ? IconSize.md : IconSize.sm;
    final textStyleRole = resolvedSize == ControlSize.lg
        ? theme.typography.bodyStrong
        : theme.typography.label;
    final corner = BorderRadius.circular(theme.radius.md);

    return CallbackShortcuts(
      bindings: {
        const SingleActivator(LogicalKeyboardKey.arrowLeft): () =>
            _moveFocus(rtl ? 1 : -1),
        const SingleActivator(LogicalKeyboardKey.arrowRight): () =>
            _moveFocus(rtl ? -1 : 1),
        const SingleActivator(LogicalKeyboardKey.arrowUp): () => _moveFocus(-1),
        const SingleActivator(LogicalKeyboardKey.arrowDown): () =>
            _moveFocus(1),
        const SingleActivator(LogicalKeyboardKey.home): () => _focusEdge(true),
        const SingleActivator(LogicalKeyboardKey.end): () => _focusEdge(false),
      },
      child: Semantics(
        container: true,
        label: widget.label,
        explicitChildNodes: true,
        child: Wrap(
          spacing: theme.space.s1,
          runSpacing: theme.space.s1,
          children: [
            for (var i = 0; i < widget.options.length; i++)
              () {
                final option = widget.options[i];
                final itemDisabled = widget.disabled || option.disabled;
                final selected = widget.values.contains(option.value);
                final showIconOnly = option.iconOnly && option.icon != null;
                return Semantics(
                  button: true,
                  toggled: selected,
                  enabled: !itemDisabled,
                  label: option.label,
                  child: Pressable(
                    focusNode: _nodes[i],
                    onPressed: itemDisabled ? null : () => _toggle(option),
                    alignment: AlignmentDirectional.center,
                    radius: corner,
                    builder: (pressed, hovered) {
                      final fill = itemDisabled
                          ? c.buttonDisabledBackground
                          : selected
                          ? (pressed
                                ? c.buttonSelectedBackgroundPressed
                                : hovered
                                ? c.buttonSelectedBackgroundHover
                                : c.buttonSelectedBackground)
                          : (pressed
                                ? c.buttonSecondaryBackgroundPressed
                                : hovered
                                ? c.buttonSecondaryBackgroundHover
                                : c.buttonSecondaryBackground);
                      final fg = itemDisabled
                          ? c.buttonDisabledText
                          : selected
                          ? c.buttonSelectedText
                          : c.buttonSecondaryText;
                      final border = itemDisabled
                          ? null
                          : selected
                          ? c.buttonSelectedBorder
                          : c.buttonSecondaryBorder;
                      return ConstrainedBox(
                        constraints: BoxConstraints(
                          minHeight: height,
                          minWidth: height,
                        ),
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            color: fill,
                            borderRadius: corner,
                            border: border == null
                                ? null
                                : Border.all(
                                    color: border,
                                    width: theme.border.widthThin,
                                  ),
                          ),
                          child: Padding(
                            padding: EdgeInsets.symmetric(
                              horizontal: showIconOnly ? 0 : padding,
                            ),
                            child: Center(
                              widthFactor: 1,
                              heightFactor: 1,
                              child: ExcludeSemantics(
                                child: showIconOnly
                                    ? Icon(
                                        option.icon!,
                                        size: iconSize,
                                        color: fg,
                                        filled: selected && !itemDisabled,
                                      )
                                    : Row(
                                        mainAxisSize: MainAxisSize.min,
                                        mainAxisAlignment:
                                            MainAxisAlignment.center,
                                        spacing: theme.space.s1_5,
                                        children: [
                                          if (option.icon case final icon?)
                                            Icon(
                                              icon,
                                              size: iconSize,
                                              color: fg,
                                              filled: selected && !itemDisabled,
                                            ),
                                          Flexible(
                                            child: Text(
                                              option.label,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: theme.text(
                                                textStyleRole,
                                                fg,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                              ),
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                );
              }(),
          ],
        ),
      ),
    );
  }
}
