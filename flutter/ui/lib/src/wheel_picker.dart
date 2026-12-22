import 'package:flutter/widgets.dart' as w;

import 'haptics.dart';
import 'text.dart';
import 'theme.dart';

/// One selectable option in a [WheelPicker].
@w.immutable
final class WheelOption {
  const WheelOption({required this.value, required this.label});

  final String value;
  final String label;
}

/// Touch-oriented vertical drum selector for choosing one value from an ordered
/// list of options.
class WheelPicker extends w.StatelessWidget {
  const WheelPicker({
    super.key,
    required this.label,
    required this.options,
    required this.value,
    this.disabled = false,
    this.onChanged,
  });

  final String label;
  final List<WheelOption> options;
  final String value;
  final bool disabled;
  final w.ValueChanged<String>? onChanged;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final colors = theme.colors;

    return w.Semantics(
      container: true,
      label: label,
      child: w.Opacity(
        opacity: disabled ? 0.5 : 1.0,
        child: w.Column(
          mainAxisSize: w.MainAxisSize.min,
          crossAxisAlignment: w.CrossAxisAlignment.stretch,
          spacing: theme.space.s1,
          children: [
            Text(label, variant: TextVariant.label, tone: TextTone.primary),
            w.Container(
              constraints: const w.BoxConstraints(maxHeight: 180),
              decoration: w.BoxDecoration(
                color: colors.backgroundSurface,
                borderRadius: w.BorderRadius.circular(theme.radius.md),
                border: w.Border.all(
                  color: colors.borderDefault,
                  width: theme.border.widthThin,
                ),
              ),
              child: w.SingleChildScrollView(
                padding: w.EdgeInsets.symmetric(vertical: theme.space.s1),
                child: w.Column(
                  mainAxisSize: w.MainAxisSize.min,
                  crossAxisAlignment: w.CrossAxisAlignment.stretch,
                  children: [
                    for (final option in options)
                      w.Semantics(
                        button: true,
                        selected: option.value == value,
                        label: option.label,
                        child: w.GestureDetector(
                          onTap: disabled
                              ? null
                              : () {
                                  triggerAcmeHaptic(AcmeHaptic.selection);
                                  onChanged?.call(option.value);
                                },
                          child: w.Container(
                            color: option.value == value
                                ? colors.accentSubtle
                                : colors.backgroundSurface,
                            padding: w.EdgeInsets.symmetric(
                              horizontal: theme.space.s3,
                              vertical: theme.space.s2,
                            ),
                            alignment: w.Alignment.center,
                            child: w.Text(
                              option.label,
                              style: theme.text(
                                option.value == value
                                    ? theme.typography.label
                                    : theme.typography.body,
                                option.value == value
                                    ? colors.accentDefault
                                    : colors.textSecondary,
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
