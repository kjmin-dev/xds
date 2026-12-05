import 'package:flutter/widgets.dart' as w;

import 'choices.dart';
import 'text.dart';
import 'theme.dart';

class CheckboxGroup<T> extends w.StatelessWidget {
  const CheckboxGroup({
    super.key,
    required this.label,
    required this.options,
    required this.values,
    required this.onChanged,
    this.description,
    this.error,
    this.disabled = false,
  });
  final String label;
  final List<ChoiceOption<T>> options;
  final List<T> values;
  final w.ValueChanged<List<T>> onChanged;
  final String? description, error;
  final bool disabled;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    return w.Semantics(
      label: label,
      explicitChildNodes: true,
      child: w.Column(
        mainAxisSize: w.MainAxisSize.min,
        crossAxisAlignment: w.CrossAxisAlignment.start,
        spacing: theme.space.s2,
        children: [
          Text(label, variant: TextVariant.label, tone: TextTone.primary),
          for (final option in options)
            w.Column(
              crossAxisAlignment: w.CrossAxisAlignment.start,
              spacing: theme.space.s1,
              children: [
                w.Semantics(
                  hint: [
                    option.description,
                    error,
                  ].whereType<String>().join(', '),
                  child: Checkbox(
                    label: option.label,
                    checked: values.contains(option.value),
                    disabled: disabled || option.disabled,
                    onChanged: (checked) {
                      final selected = values.toSet();
                      if (checked) {
                        selected.add(option.value);
                      } else {
                        selected.remove(option.value);
                      }
                      onChanged(
                        options
                            .map((item) => item.value)
                            .toSet()
                            .where(selected.contains)
                            .toList(),
                      );
                    },
                  ),
                ),
                if (option.description case final help?)
                  Text(
                    help,
                    variant: TextVariant.detail,
                    tone: TextTone.secondary,
                  ),
              ],
            ),
          if (error ?? description case final help?)
            w.Semantics(
              liveRegion: error != null,
              child: Text(
                help,
                variant: TextVariant.detail,
                tone: error != null ? TextTone.danger : TextTone.secondary,
              ),
            ),
        ],
      ),
    );
  }
}
