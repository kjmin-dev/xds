import 'dart:ui' show SemanticsRole;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;

import 'button.dart'
    show
        ButtonBorderWidthRef,
        ButtonColorRef,
        ButtonRadiusRef,
        resolveVariantColor;
import 'defaults.dart';
import 'icon.dart';
import 'pressable.dart';
import 'text.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

class ChoiceOption<T> {
  const ChoiceOption(
    this.value,
    this.label, {
    this.description,
    this.icon,
    this.disabled = false,
  });
  final T value;
  final String label;
  final String? description;
  final IconName? icon;
  final bool disabled;
}

class Switch extends w.StatelessWidget {
  const Switch({
    super.key,
    this.label,
    this.accessibilityLabel,
    required this.checked,
    required this.onChanged,
    this.disabled = false,
  });
  final String? label, accessibilityLabel;
  final bool checked, disabled;
  final w.ValueChanged<bool> onChanged;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors, s = theme.sizes;
    final track = disabled
        ? c.switchDisabledTrack
        : checked
        ? c.switchTrackOn
        : c.switchTrack;
    final thumb = s.switchHeight - 2 * theme.space.s0_5;
    return w.Semantics(
      toggled: checked,
      enabled: !disabled,
      label: accessibilityLabel ?? label,
      child: Pressable(
        onPressed: disabled ? null : () => onChanged(!checked),
        builder: (_, _) => w.ExcludeSemantics(
          child: w.Row(
            mainAxisSize: w.MainAxisSize.min,
            spacing: theme.space.s2,
            children: [
              w.Container(
                width: s.switchWidth,
                height: s.switchHeight,
                padding: w.EdgeInsets.all(theme.space.s0_5),
                decoration: w.BoxDecoration(
                  color: track,
                  borderRadius: w.BorderRadius.circular(theme.radius.full),
                ),
                child: w.AnimatedAlign(
                  duration: theme.reducedMotion
                      ? Duration.zero
                      : theme.motion.durationFast,
                  curve: theme.motion.easingStandard,
                  alignment: checked
                      ? w.AlignmentDirectional.centerEnd
                      : w.AlignmentDirectional.centerStart,
                  child: w.Container(
                    width: thumb,
                    height: thumb,
                    decoration: w.BoxDecoration(
                      shape: w.BoxShape.circle,
                      color: disabled ? c.switchDisabledThumb : c.switchThumb,
                    ),
                  ),
                ),
              ),
              if (label case final label?)
                w.Flexible(
                  child: w.Text(
                    label,
                    style: theme.text(
                      theme.typography.body,
                      disabled ? c.textDisabled : c.textPrimary,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class Checkbox extends w.StatelessWidget {
  const Checkbox({
    super.key,
    this.label,
    this.accessibilityLabel,
    required this.checked,
    required this.onChanged,
    this.disabled = false,
    this.indeterminate = false,
  });
  final String? label, accessibilityLabel;
  final bool checked, disabled;

  /// Shows a dash in place of the check and reports the checkbox as mixed, whatever [checked]
  /// is: a checkbox for a group of which some are checked. A press still reports the opposite
  /// of [checked], and the app clears it in [onChanged]. Leave [checked] false with it, so that
  /// a press checks the whole group.
  final bool indeterminate;
  final w.ValueChanged<bool> onChanged;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final fill = disabled
        ? c.checkboxDisabledBackground
        : checked || indeterminate
        ? c.checkboxBackgroundChecked
        : null;
    return w.Semantics(
      // Flutter takes a mixed checkbox as one that is not checked.
      checked: checked && !indeterminate,
      mixed: indeterminate,
      enabled: !disabled,
      label: accessibilityLabel ?? label,
      child: Pressable(
        onPressed: disabled ? null : () => onChanged(!checked),
        builder: (_, _) => w.ExcludeSemantics(
          child: w.Row(
            mainAxisSize: w.MainAxisSize.min,
            spacing: theme.space.s2,
            children: [
              w.Container(
                width: theme.sizes.checkbox,
                height: theme.sizes.checkbox,
                alignment: w.Alignment.center,
                decoration: w.BoxDecoration(
                  color: fill,
                  borderRadius: w.BorderRadius.circular(theme.radius.sm),
                  border: checked || indeterminate || disabled
                      ? null
                      : w.Border.all(
                          color: c.checkboxBorder,
                          width: theme.border.widthThick,
                        ),
                ),
                child: checked || indeterminate
                    ? Icon(
                        indeterminate ? IconName.minus : IconName.check,
                        size: IconSize.sm,
                        color: disabled
                            ? c.checkboxDisabledMark
                            : c.checkboxMark,
                      )
                    : null,
              ),
              if (label case final label?)
                w.Flexible(
                  child: w.Text(
                    label,
                    style: theme.text(
                      theme.typography.body,
                      disabled ? c.textDisabled : c.textPrimary,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class RadioGroup<T> extends w.StatelessWidget {
  const RadioGroup({
    super.key,
    required this.label,
    required this.options,
    required this.value,
    required this.onChanged,
    this.disabled = false,
    this.error,
  });
  final String label;
  final List<ChoiceOption<T>> options;
  final T? value;
  final w.ValueChanged<T> onChanged;
  final bool disabled;
  final String? error;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    return w.Semantics(
      label: label,
      explicitChildNodes: true,
      child: w.RadioGroup<T>(
        groupValue: value,
        onChanged: (next) {
          if (next != null) onChanged(next);
        },
        child: w.Builder(
          builder: (context) => w.Column(
            mainAxisSize: w.MainAxisSize.min,
            crossAxisAlignment: w.CrossAxisAlignment.stretch,
            spacing: theme.space.s1,
            children: [
              Text(label, variant: TextVariant.label, tone: TextTone.inherit),
              for (final option in options)
                _ChoiceRadio<T>(
                  key: w.ValueKey(option.value),
                  value: option.value,
                  enabled: !disabled && !option.disabled,
                  builder: (_, state) {
                    final off = disabled || option.disabled,
                        selected = option.value == value;
                    return w.Container(
                      constraints: w.BoxConstraints(
                        minHeight: theme.sizes.targetMin,
                      ),
                      alignment: w.AlignmentDirectional.centerStart,
                      decoration: state.states.contains(w.WidgetState.focused)
                          ? w.BoxDecoration(
                              border: w.Border.all(
                                color: c.borderFocus,
                                width: theme.focus.width,
                              ),
                              borderRadius: w.BorderRadius.circular(
                                theme.radius.sm,
                              ),
                            )
                          : null,
                      child: w.Row(
                        spacing: theme.space.s2,
                        children: [
                          w.Container(
                            width: theme.sizes.radio,
                            height: theme.sizes.radio,
                            alignment: w.Alignment.center,
                            decoration: w.BoxDecoration(
                              shape: w.BoxShape.circle,
                              color: off ? c.radioDisabledBackground : null,
                              border: w.Border.all(
                                color: off
                                    ? c.radioDisabledBackground
                                    : selected
                                    ? c.radioBorderChecked
                                    : c.radioBorder,
                                width: theme.border.widthThick,
                              ),
                            ),
                            child: selected
                                ? w.FractionallySizedBox(
                                    widthFactor: .5,
                                    heightFactor: .5,
                                    child: w.DecoratedBox(
                                      decoration: w.BoxDecoration(
                                        shape: w.BoxShape.circle,
                                        color: off
                                            ? c.radioDisabledDot
                                            : c.radioDot,
                                      ),
                                    ),
                                  )
                                : null,
                          ),
                          w.Expanded(
                            child: w.Column(
                              mainAxisSize: w.MainAxisSize.min,
                              crossAxisAlignment: w.CrossAxisAlignment.start,
                              children: [
                                w.Text(
                                  option.label,
                                  style: theme.text(
                                    theme.typography.body,
                                    off ? c.textDisabled : c.textPrimary,
                                  ),
                                ),
                                if (option.description case final desc?)
                                  w.Text(
                                    desc,
                                    style: theme.text(
                                      theme.typography.detail,
                                      off ? c.textDisabled : c.textSecondary,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              if (error case final error?)
                w.Semantics(
                  liveRegion: true,
                  child: Text(
                    error,
                    variant: TextVariant.footnote,
                    tone: TextTone.danger,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class SegmentedControl<T> extends w.StatelessWidget {
  const SegmentedControl({
    super.key,
    required this.options,
    required this.value,
    required this.onChanged,
    this.fullWidth = false,
    this.label,
  });
  final List<ChoiceOption<T>> options;
  final T value;
  final w.ValueChanged<T> onChanged;
  final bool fullWidth;
  final String? label;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final colors = theme.colors;
    final inset = theme.space.s1;
    final corner = w.BorderRadius.circular(theme.radius.md - inset);
    final selected = options.indexWhere((option) => option.value == value);
    final group = w.RadioGroup<T>(
      groupValue: value,
      onChanged: (next) {
        if (next != null) onChanged(next);
      },
      child: w.Stack(
        fit: w.StackFit.passthrough,
        children: [
          if (selected >= 0)
            w.Positioned.fill(
              child: w.AnimatedAlign(
                duration: theme.reducedMotion
                    ? Duration.zero
                    : theme.motion.durationFast,
                curve: theme.motion.easingStandard,
                alignment: w.AlignmentDirectional(
                  options.length < 2
                      ? 0
                      : 2 * selected / (options.length - 1) - 1,
                  0,
                ),
                child: w.FractionallySizedBox(
                  widthFactor: 1 / options.length,
                  heightFactor: 1,
                  child: w.DecoratedBox(
                    decoration: w.BoxDecoration(
                      color: colors.segmentedSelectedBackground,
                      borderRadius: corner,
                      border: w.Border.all(
                        color: colors.segmentedSelectedBorder,
                        width: theme.border.widthThin,
                      ),
                      boxShadow: [theme.shadow.subtle.toBoxShadow()],
                    ),
                  ),
                ),
              ),
            ),
          w.Row(
            children: [
              for (final option in options)
                w.Expanded(
                  child: _ChoiceRadio<T>(
                    key: w.ValueKey(option.value),
                    value: option.value,
                    enabled: !option.disabled,
                    builder: (_, state) => w.Container(
                      alignment: w.Alignment.center,
                      padding: w.EdgeInsets.symmetric(
                        horizontal: theme.space.s4,
                      ),
                      decoration: state.states.contains(w.WidgetState.focused)
                          ? w.BoxDecoration(
                              borderRadius: corner,
                              border: w.Border.all(
                                color: colors.borderFocus,
                                width: theme.focus.width,
                              ),
                            )
                          : null,
                      child: w.Text(
                        option.label,
                        maxLines: 1,
                        overflow: w.TextOverflow.ellipsis,
                        style: theme.text(
                          theme.typography.label,
                          option.disabled
                              ? colors.textDisabled
                              : value == option.value
                              ? colors.segmentedSelectedText
                              : colors.segmentedText,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
    final track = w.Semantics(
      container: label != null,
      label: label,
      explicitChildNodes: true,
      child: w.Container(
        height: theme.sizes.controlMd,
        padding: w.EdgeInsets.all(inset),
        decoration: w.BoxDecoration(
          color: colors.segmentedTrack,
          borderRadius: w.BorderRadius.circular(theme.radius.md),
        ),
        child: group,
      ),
    );
    if (fullWidth) return track;
    // Give every segment the widest label's width even when the parent stretches its children.
    return w.Align(
      alignment: w.AlignmentDirectional.centerStart,
      widthFactor: 1,
      heightFactor: 1,
      child: w.IntrinsicWidth(child: track),
    );
  }
}

/// Either a built-in [ChipVariant] or a project-defined [CustomChipVariant] exported by
/// `xds export-variants --format flutter`.
sealed class ChipVariantStyle {
  const ChipVariantStyle();
}

/// Built-in visual variants of [Chip].
enum ChipVariant implements ChipVariantStyle { standard }

@w.immutable
final class ChipStateSpec {
  const ChipStateSpec({
    required this.background,
    required this.foreground,
    this.borderColor = const ButtonColorRef.none(),
  });
  final ButtonColorRef background;
  final ButtonColorRef foreground;
  final ButtonColorRef borderColor;
}

@w.immutable
final class ChipSelectedStateSpec {
  const ChipSelectedStateSpec({
    required this.background,
    required this.backgroundHover,
    required this.backgroundPressed,
    required this.foreground,
    required this.borderColor,
  });
  final ButtonColorRef background;
  final ButtonColorRef backgroundHover;
  final ButtonColorRef backgroundPressed;
  final ButtonColorRef foreground;
  final ButtonColorRef borderColor;
}

@w.immutable
final class ChipDisabledStateSpec {
  const ChipDisabledStateSpec({
    required this.background,
    required this.foreground,
    this.borderColor = const ButtonColorRef.none(),
  });
  final ButtonColorRef background;
  final ButtonColorRef foreground;
  final ButtonColorRef borderColor;
}

@w.immutable
final class ChipAppearanceSpec {
  const ChipAppearanceSpec({
    required this.background,
    required this.foreground,
    this.borderColor = const ButtonColorRef.none(),
    this.borderWidth = ButtonBorderWidthRef.none,
    this.radius = ButtonRadiusRef.inherit,
    required this.hover,
    required this.pressed,
    required this.selected,
    required this.disabled,
  });
  final ButtonColorRef background;
  final ButtonColorRef foreground;
  final ButtonColorRef borderColor;
  final ButtonBorderWidthRef borderWidth;
  final ButtonRadiusRef radius;
  final ChipStateSpec hover;
  final ChipStateSpec pressed;
  final ChipSelectedStateSpec selected;
  final ChipDisabledStateSpec disabled;
}

/// A validated, project-defined visual variant for [Chip].
@w.immutable
final class CustomChipVariant extends ChipVariantStyle {
  const CustomChipVariant({
    required this.name,
    required this.base,
    this.description,
    required this.appearance,
  });
  final String name;
  final ChipVariant base;
  final String? description;
  final ChipAppearanceSpec appearance;
}

double _resolveChipRadius(ButtonRadiusRef ref, AcmeThemeData theme) =>
    switch (ref) {
      ButtonRadiusRef.inherit => theme.radius.full,
      ButtonRadiusRef.sm => theme.radius.sm,
      ButtonRadiusRef.md => theme.radius.md,
      ButtonRadiusRef.lg => theme.radius.lg,
      ButtonRadiusRef.xl => theme.radius.xl,
      ButtonRadiusRef.full => theme.radius.full,
    };

class Chip extends w.StatelessWidget {
  const Chip({
    super.key,
    this.variant,
    required this.label,
    required this.onPressed,
    this.selected = false,
    this.disabled = false,
    this.iconStart,
  });
  final ChipVariantStyle? variant;
  final String label;
  final w.VoidCallback? onPressed;
  final bool selected, disabled;
  final IconName? iconStart;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final effectiveVariant =
        variant ?? Defaults.of(context).chip.variant ?? ChipVariant.standard;
    final custom = effectiveVariant is CustomChipVariant
        ? effectiveVariant.appearance
        : null;
    final corner = w.BorderRadius.circular(
      custom != null
          ? _resolveChipRadius(custom.radius, theme)
          : theme.radius.full,
    );
    final off = disabled || onPressed == null;
    final ink = custom != null
        ? (off
              ? (resolveVariantColor(custom.disabled.foreground, theme) ??
                    c.chipDisabledText)
              : selected
              ? (resolveVariantColor(custom.selected.foreground, theme) ??
                    c.chipSelectedText)
              : (resolveVariantColor(custom.foreground, theme) ?? c.chipText))
        : (off
              ? c.chipDisabledText
              : selected
              ? c.chipSelectedText
              : c.chipText);
    final borderWidth =
        custom != null && custom.borderWidth == ButtonBorderWidthRef.thick
        ? theme.border.widthThick
        : theme.border.widthThin;
    return w.Semantics(
      button: true,
      toggled: selected,
      enabled: !off,
      child: Pressable(
        onPressed: off ? null : onPressed,
        radius: corner,
        builder: (pressed, hovered) {
          final bg = custom != null
              ? (off
                    ? resolveVariantColor(custom.disabled.background, theme)
                    : selected
                    ? (pressed
                          ? resolveVariantColor(
                              custom.selected.backgroundPressed,
                              theme,
                            )
                          : hovered
                          ? resolveVariantColor(
                              custom.selected.backgroundHover,
                              theme,
                            )
                          : resolveVariantColor(
                              custom.selected.background,
                              theme,
                            ))
                    : (pressed
                          ? resolveVariantColor(
                              custom.pressed.background,
                              theme,
                            )
                          : hovered
                          ? resolveVariantColor(custom.hover.background, theme)
                          : resolveVariantColor(custom.background, theme)))
              : (off
                    ? c.chipDisabledBackground
                    : selected
                    ? (pressed
                          ? c.chipSelectedBackgroundPressed
                          : hovered
                          ? c.chipSelectedBackgroundHover
                          : c.chipSelectedBackground)
                    : (pressed
                          ? c.chipBackgroundPressed
                          : hovered
                          ? c.chipBackgroundHover
                          : c.chipBackground));
          final borderColor = custom != null
              ? (off
                    ? resolveVariantColor(custom.disabled.borderColor, theme)
                    : selected
                    ? (resolveVariantColor(
                            custom.selected.borderColor,
                            theme,
                          ) ??
                          c.chipSelectedBorder)
                    : pressed
                    ? resolveVariantColor(custom.pressed.borderColor, theme)
                    : hovered
                    ? resolveVariantColor(custom.hover.borderColor, theme)
                    : resolveVariantColor(custom.borderColor, theme))
              : (selected && !off ? c.chipSelectedBorder : null);
          return w.Container(
            constraints: w.BoxConstraints(minHeight: theme.sizes.chip),
            padding: w.EdgeInsets.symmetric(horizontal: theme.space.s3),
            decoration: w.BoxDecoration(
              color: bg,
              borderRadius: corner,
              border: borderColor != null
                  ? w.Border.all(color: borderColor, width: borderWidth)
                  : null,
            ),
            child: w.Row(
              mainAxisSize: w.MainAxisSize.min,
              spacing: theme.space.s1,
              children: [
                if ((selected ? IconName.check : iconStart) case final icon?)
                  Icon(icon, size: IconSize.sm, color: ink),
                w.Text(label, style: theme.text(theme.typography.label, ink)),
              ],
            ),
          );
        },
      ),
    );
  }
}

class ChipBar extends w.StatelessWidget {
  const ChipBar({super.key, required this.label, required this.children});
  final String label;
  final List<w.Widget> children;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    return w.Semantics(
      container: true,
      explicitChildNodes: true,
      label: label,
      child: w.SingleChildScrollView(
        scrollDirection: w.Axis.horizontal,
        padding: w.EdgeInsets.all(theme.focus.width),
        child: w.Row(spacing: theme.space.s2, children: children),
      ),
    );
  }
}

class Tabs<T> extends w.StatefulWidget {
  const Tabs({
    super.key,
    required this.label,
    required this.items,
    required this.value,
    required this.onChanged,
    this.fullWidth = false,
  });
  final String label;
  final List<ChoiceOption<T>> items;
  final T value;
  final w.ValueChanged<T> onChanged;
  final bool fullWidth;

  @override
  w.State<Tabs<T>> createState() => _TabsState<T>();
}

class _TabsState<T> extends w.State<Tabs<T>> {
  final List<w.FocusNode> _nodes = [];

  @override
  void initState() {
    super.initState();
    _syncNodes();
  }

  @override
  void didUpdateWidget(Tabs<T> old) {
    super.didUpdateWidget(old);
    if (old.items.length != widget.items.length) _syncNodes();
  }

  void _syncNodes() {
    while (_nodes.length < widget.items.length) {
      _nodes.add(w.FocusNode());
    }
    while (_nodes.length > widget.items.length) {
      _nodes.removeLast().dispose();
    }
  }

  @override
  void dispose() {
    for (final node in _nodes) {
      node.dispose();
    }
    super.dispose();
  }

  List<int> get _enabledIndices => [
    for (var i = 0; i < widget.items.length; i++)
      if (!widget.items[i].disabled) i,
  ];

  void _selectIndex(int index) {
    final node = _nodes[index];
    node.requestFocus();
    if (node.context case final ctx?) {
      w.Scrollable.ensureVisible(ctx);
    }
    final next = widget.items[index].value;
    if (next != widget.value) widget.onChanged(next);
  }

  void _move(int delta) {
    final enabled = _enabledIndices;
    if (enabled.isEmpty) return;
    final focused = enabled.indexWhere((i) => _nodes[i].hasFocus);
    final current = focused >= 0
        ? focused
        : enabled.indexWhere((i) => widget.items[i].value == widget.value);
    final target = current < 0
        ? (delta > 0 ? enabled.first : enabled.last)
        : enabled[(current + delta) % enabled.length];
    _selectIndex(target);
  }

  void _focusEdge(bool first) {
    final enabled = _enabledIndices;
    if (enabled.isEmpty) return;
    _selectIndex(first ? enabled.first : enabled.last);
  }

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final rtl = w.Directionality.of(context) == w.TextDirection.rtl;
    final tabs = <w.Widget>[
      for (var i = 0; i < widget.items.length; i++)
        () {
          final item = widget.items[i];
          return w.Semantics(
            container: true,
            excludeSemantics: true,
            label: item.label,
            onTap: item.disabled ? null : () => widget.onChanged(item.value),
            role: SemanticsRole.tab,
            selected: item.value == widget.value,
            enabled: !item.disabled,
            child: Pressable(
              minTarget: false,
              focusNode: _nodes[i],
              onPressed: item.disabled
                  ? null
                  : () => widget.onChanged(item.value),
              builder: (_, hovered) {
                final selected = item.value == widget.value;
                final color = item.disabled
                    ? c.textDisabled
                    : selected
                    ? c.tabsTextSelected
                    : hovered
                    ? c.tabsTextHover
                    : c.tabsText;
                return w.Container(
                  alignment: w.Alignment.center,
                  constraints: w.BoxConstraints(minHeight: theme.sizes.tab),
                  padding: w.EdgeInsets.symmetric(horizontal: theme.space.s3),
                  decoration: w.BoxDecoration(
                    border: w.Border(
                      bottom: w.BorderSide(
                        color: selected ? c.tabsIndicator : c.tabsBorder,
                        width: selected
                            ? theme.border.widthThick
                            : theme.border.widthThin,
                      ),
                    ),
                  ),
                  child: w.Row(
                    mainAxisSize: w.MainAxisSize.min,
                    spacing: theme.space.s1,
                    children: [
                      if (item.icon case final icon?)
                        Icon(icon, size: IconSize.sm, color: color),
                      w.Text(
                        item.label,
                        maxLines: 1,
                        style: theme.text(theme.typography.label, color),
                      ),
                    ],
                  ),
                );
              },
            ),
          );
        }(),
    ];
    final row = w.Row(
      mainAxisSize: widget.fullWidth ? w.MainAxisSize.max : w.MainAxisSize.min,
      children: [
        for (final tab in tabs)
          if (widget.fullWidth) w.Expanded(child: tab) else tab,
      ],
    );
    final tabList = w.CallbackShortcuts(
      bindings: {
        const w.SingleActivator(LogicalKeyboardKey.arrowLeft): () =>
            _move(rtl ? 1 : -1),
        const w.SingleActivator(LogicalKeyboardKey.arrowRight): () =>
            _move(rtl ? -1 : 1),
        const w.SingleActivator(LogicalKeyboardKey.home): () =>
            _focusEdge(true),
        const w.SingleActivator(LogicalKeyboardKey.end): () =>
            _focusEdge(false),
      },
      child: w.Semantics(
        container: true,
        role: SemanticsRole.tabBar,
        label: widget.label,
        explicitChildNodes: true,
        child: row,
      ),
    );
    // Keep the scroll container outside the tab list so assistive technology sees its tabs as direct children.
    return widget.fullWidth
        ? tabList
        : w.SingleChildScrollView(
            scrollDirection: w.Axis.horizontal,
            padding: w.EdgeInsets.all(theme.focus.width),
            child: tabList,
          );
  }
}

class _ChoiceRadio<T> extends w.StatefulWidget {
  const _ChoiceRadio({
    super.key,
    required this.value,
    required this.enabled,
    required this.builder,
  });
  final T value;
  final bool enabled;
  final w.RadioBuilder builder;
  @override
  w.State<_ChoiceRadio<T>> createState() => _ChoiceRadioState<T>();
}

class _ChoiceRadioState<T> extends w.State<_ChoiceRadio<T>> {
  final focus = w.FocusNode();
  @override
  void dispose() {
    focus.dispose();
    super.dispose();
  }

  @override
  w.Widget build(w.BuildContext context) => w.RawRadio<T>(
    value: widget.value,
    groupRegistry: w.RadioGroup.maybeOf<T>(context),
    mouseCursor: w.WidgetStatePropertyAll(
      widget.enabled ? w.SystemMouseCursors.click : w.SystemMouseCursors.basic,
    ),
    toggleable: false,
    autofocus: false,
    focusNode: focus,
    enabled: widget.enabled,
    builder: widget.builder,
  );
}
