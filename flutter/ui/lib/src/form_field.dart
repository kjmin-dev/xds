import 'package:flutter/widgets.dart';

import 'theme.dart';

/// Wraps a form control with a label, required indicator, description, and error message.
class FormField extends StatelessWidget {
  const FormField({
    super.key,
    required this.label,
    this.description,
    this.error,
    this.required = false,
    this.disabled = false,
    this.child,
  });

  final String label;
  final String? description;
  final String? error;
  final bool required;
  final bool disabled;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;

    return Opacity(
      opacity: disabled ? 0.6 : 1,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: theme.space.s1,
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            spacing: theme.space.s1,
            children: [
              Text(
                label,
                style: theme.text(theme.typography.label, c.textPrimary),
              ),
              if (required)
                Text(
                  '*',
                  style: theme.text(theme.typography.label, c.statusDanger),
                ),
            ],
          ),
          ?child,
          if (description != null && error == null)
            Text(
              description!,
              style: theme.text(theme.typography.detail, c.textSecondary),
            ),
          if (error != null)
            Text(
              error!,
              style: theme.text(theme.typography.detail, c.statusDanger),
            ),
        ],
      ),
    );
  }
}
