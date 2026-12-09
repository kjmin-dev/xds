import 'package:flutter/widgets.dart';

import 'theme.dart';

/// Groups related form controls under a visible legend with optional description and error.
class Fieldset extends StatelessWidget {
  const Fieldset({
    super.key,
    required this.legend,
    this.description,
    this.error,
    this.disabled = false,
    this.child,
  });

  final String legend;
  final String? description;
  final String? error;
  final bool disabled;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final borderColor = error != null ? c.fieldBorderInvalid : c.borderDefault;

    return Semantics(
      container: true,
      enabled: !disabled,
      label: legend,
      child: Opacity(
        opacity: disabled ? 0.6 : 1,
        child: Container(
          padding: EdgeInsets.all(theme.space.s4),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(theme.radius.md),
            border: Border.all(
              color: borderColor,
              width: theme.border.widthThin,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            spacing: theme.space.s3,
            children: [
              Text(
                legend,
                style: theme.text(theme.typography.bodyStrong, c.textPrimary),
              ),
              if (description != null)
                Text(
                  description!,
                  style: theme.text(theme.typography.detail, c.textSecondary),
                ),
              ?child,
              if (error != null)
                Text(
                  error!,
                  style: theme.text(theme.typography.detail, c.statusDanger),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
