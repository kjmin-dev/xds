import 'package:flutter/widgets.dart' as w;

import 'defaults.dart';
import 'icon.dart';
import 'tokens/tokens.g.dart';
import 'labels.dart';
import 'pressable.dart';
import 'text.dart';
import 'theme.dart';

enum StepsLayout { horizontal, vertical }

class StepItem {
  const StepItem({
    required this.value,
    required this.label,
    this.description,
    this.completed = false,
    this.disabled = false,
    this.error,
  });
  final String value, label;
  final String? description, error;
  final bool completed, disabled;
}

class Steps extends w.StatelessWidget {
  const Steps({
    super.key,
    required this.label,
    required this.steps,
    required this.value,
    this.onChanged,
    this.layout,
    this.completedLabel,
  });
  final String label;
  final List<StepItem> steps;
  final String? value;
  final w.ValueChanged<String>? onChanged;
  final StepsLayout? layout;
  final String? completedLabel;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), labels = Labels.of(context);
    final vertical =
        (layout ??
            Defaults.of(context).steps.layout ??
            StepsLayout.horizontal) ==
        StepsLayout.vertical;
    final rows = [
      for (final (index, item) in steps.indexed)
        () {
          final labelText = Text(
            item.label,
            variant: TextVariant.label,
            tone: item.disabled ? TextTone.secondary : TextTone.primary,
          );
          final content = w.Row(
            mainAxisSize: w.MainAxisSize.min,
            crossAxisAlignment: w.CrossAxisAlignment.start,
            spacing: theme.space.s2,
            children: [
              w.ExcludeSemantics(
                child: w.Container(
                  width: theme.sizes.controlMd,
                  height: theme.sizes.controlMd,
                  alignment: w.Alignment.center,
                  decoration: w.BoxDecoration(
                    shape: w.BoxShape.circle,
                    border: w.Border.all(
                      color: value == item.value
                          ? theme.colors.borderFocus
                          : theme.colors.borderStrong,
                      width: value == item.value
                          ? theme.border.widthThick
                          : theme.border.widthThin,
                    ),
                  ),
                  child: item.completed && item.error == null
                      ? Icon(
                          IconName.check,
                          size: IconSize.sm,
                          color: theme.colors.textPrimary,
                        )
                      : Text(
                          item.error != null ? '!' : '${index + 1}',
                          variant: TextVariant.body,
                          tone: TextTone.primary,
                        ),
                ),
              ),
              w.Flexible(
                child: w.Column(
                  mainAxisSize: w.MainAxisSize.min,
                  crossAxisAlignment: w.CrossAxisAlignment.start,
                  spacing: theme.space.s1,
                  children: [
                    if (onChanged != null)
                      w.ConstrainedBox(
                        constraints: w.BoxConstraints(
                          minHeight: theme.sizes.targetMin,
                          minWidth: theme.sizes.targetMin,
                        ),
                        child: w.Align(
                          alignment: w.AlignmentDirectional.centerStart,
                          widthFactor: 1,
                          heightFactor: 1,
                          child: labelText,
                        ),
                      )
                    else
                      labelText,
                    if (item.completed && item.error == null)
                      Text(
                        completedLabel ?? labels.stepCompleted,
                        variant: TextVariant.detail,
                        tone: TextTone.secondary,
                      ),
                    if (item.description case final help?)
                      Text(
                        help,
                        variant: TextVariant.detail,
                        tone: TextTone.secondary,
                      ),
                    if (item.error case final error?)
                      Text(
                        error,
                        variant: TextVariant.detail,
                        tone: TextTone.danger,
                      ),
                  ],
                ),
              ),
            ],
          );
          return w.Semantics(
            selected: value == item.value,
            button: onChanged != null,
            enabled: !item.disabled,
            child: onChanged == null
                ? content
                : Pressable(
                    minTarget: false,
                    onPressed: item.disabled
                        ? null
                        : () => onChanged!(item.value),
                    builder: (_, _) => content,
                  ),
          );
        }(),
    ];
    return w.Semantics(
      label: label,
      explicitChildNodes: true,
      child: vertical
          ? w.Column(
              mainAxisSize: w.MainAxisSize.min,
              crossAxisAlignment: w.CrossAxisAlignment.start,
              spacing: theme.space.s4,
              children: rows,
            )
          : w.Wrap(
              spacing: theme.space.s4,
              runSpacing: theme.space.s4,
              children: rows,
            ),
    );
  }
}
