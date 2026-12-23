import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart' as w;

import 'defaults.dart';
import 'haptics.dart';
import 'icon.dart';
import 'pressable.dart';
import 'text.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Size of a [NativeSelect].
enum NativeSelectSize { sm, md, lg }

/// One option in a [NativeSelect].
@w.immutable
final class NativeSelectOption {
  const NativeSelectOption({
    required this.value,
    required this.label,
    this.disabled = false,
  });

  final String value;
  final String label;
  final bool disabled;
}

/// Lightweight single-option picker for mobile and desktop targets.
class NativeSelect extends w.StatefulWidget {
  const NativeSelect({
    super.key,
    required this.label,
    required this.options,
    this.value,
    this.placeholder,
    this.size,
    this.disabled = false,
    this.error,
    this.onChanged,
  });

  final String label;
  final List<NativeSelectOption> options;
  final String? value;
  final String? placeholder;
  final NativeSelectSize? size;
  final bool disabled;
  final String? error;
  final w.ValueChanged<String>? onChanged;

  @override
  w.State<NativeSelect> createState() => _NativeSelectState();
}

class _NativeSelectState extends w.State<NativeSelect> {
  bool _expanded = false;
  final _field = w.FocusNode(debugLabel: 'NativeSelect');
  final _options = w.FocusNode(canRequestFocus: false, skipTraversal: true);

  @override
  void dispose() {
    _field.dispose();
    _options.dispose();
    super.dispose();
  }

  void _toggle() => setState(() => _expanded = !_expanded);

  void _close() {
    // The option that has the focus goes away with the list.
    if (_options.hasFocus) _field.requestFocus();
    setState(() => _expanded = false);
  }

  void _choose(NativeSelectOption option) {
    triggerAcmeHaptic(AcmeHaptic.selection);
    widget.onChanged?.call(option.value);
    _close();
  }

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final colors = theme.colors;
    final resolvedSize =
        widget.size ??
        Defaults.of(context).nativeSelect.size ??
        NativeSelectSize.md;
    final minHeight = switch (resolvedSize) {
      NativeSelectSize.sm => theme.sizes.controlSm,
      NativeSelectSize.md => theme.sizes.controlMd,
      NativeSelectSize.lg => theme.sizes.controlLg,
    };

    NativeSelectOption? selected;
    for (final option in widget.options) {
      if (option.value == widget.value) {
        selected = option;
        break;
      }
    }
    final displayText = selected?.label ?? widget.placeholder ?? '';
    final borderColor = widget.error != null
        ? colors.statusDanger
        : colors.fieldBorder;

    final corner = w.BorderRadius.circular(theme.radius.md);
    final content = w.Column(
      mainAxisSize: w.MainAxisSize.min,
      crossAxisAlignment: w.CrossAxisAlignment.stretch,
      spacing: theme.space.s1,
      children: [
        // The field has it as its name.
        w.ExcludeSemantics(
          child: Text(
            widget.label,
            variant: TextVariant.label,
            tone: TextTone.primary,
          ),
        ),
        w.Opacity(
          opacity: widget.disabled ? 0.5 : 1.0,
          child: w.Semantics(
            container: true,
            button: true,
            enabled: !widget.disabled,
            label: widget.label,
            value: displayText,
            expanded: _expanded && !widget.disabled,
            excludeSemantics: true,
            onTap: widget.disabled ? null : _toggle,
            child: Pressable(
              onPressed: widget.disabled ? null : _toggle,
              focusNode: _field,
              radius: corner,
              minTarget: false,
              builder: (_, _) => w.Container(
                constraints: w.BoxConstraints(minHeight: minHeight),
                padding: w.EdgeInsets.symmetric(
                  horizontal: theme.space.s3,
                  vertical: theme.space.s2,
                ),
                decoration: w.BoxDecoration(
                  color: colors.fieldBackground,
                  borderRadius: corner,
                  border: w.Border.all(
                    color: borderColor,
                    width: theme.border.widthThin,
                  ),
                ),
                child: w.Row(
                  mainAxisAlignment: w.MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      displayText,
                      variant: TextVariant.body,
                      tone: selected != null
                          ? TextTone.primary
                          : TextTone.secondary,
                    ),
                    Icon(
                      _expanded ? IconName.chevronUp : IconName.chevronDown,
                      size: IconSize.sm,
                      color: colors.textSecondary,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        if (_expanded && !widget.disabled)
          w.Container(
            padding: w.EdgeInsets.symmetric(vertical: theme.space.s1),
            decoration: w.BoxDecoration(
              color: colors.backgroundSurface,
              borderRadius: corner,
              border: w.Border.all(
                color: colors.borderDefault,
                width: theme.border.widthThin,
              ),
            ),
            child: w.Focus(
              focusNode: _options,
              child: w.Column(
                mainAxisSize: w.MainAxisSize.min,
                crossAxisAlignment: w.CrossAxisAlignment.stretch,
                children: [
                  for (final option in widget.options)
                    w.Opacity(
                      opacity: option.disabled ? 0.5 : 1.0,
                      child: w.Semantics(
                        container: true,
                        button: true,
                        enabled: !option.disabled,
                        selected: option.value == widget.value,
                        child: Pressable(
                          onPressed: option.disabled
                              ? null
                              : () => _choose(option),
                          minTarget: false,
                          builder: (_, _) => w.Container(
                            color: option.value == widget.value
                                ? colors.accentSubtle
                                : colors.backgroundSurface,
                            padding: w.EdgeInsets.symmetric(
                              horizontal: theme.space.s3,
                              vertical: theme.space.s2,
                            ),
                            child: w.Row(
                              mainAxisAlignment:
                                  w.MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  option.label,
                                  variant: TextVariant.body,
                                  tone: TextTone.primary,
                                ),
                                if (option.value == widget.value)
                                  Icon(
                                    IconName.check,
                                    size: IconSize.sm,
                                    color: colors.accentDefault,
                                  ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        if (widget.error != null)
          Text(
            widget.error!,
            variant: TextVariant.footnote,
            tone: TextTone.danger,
          ),
      ],
    );
    return w.CallbackShortcuts(
      bindings: {
        if (_expanded)
          const w.SingleActivator(LogicalKeyboardKey.escape): _close,
      },
      child: content,
    );
  }
}
