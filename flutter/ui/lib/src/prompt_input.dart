import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart';
import 'choices.dart';
import 'fields.dart';
import 'labels.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Selectable model option in a [PromptInput].
@immutable
final class PromptOption {
  const PromptOption({required this.value, required this.label});

  final String value;
  final String label;
}

/// Attached file or context chip shown in a [PromptInput].
@immutable
final class PromptAttachment {
  const PromptAttachment({required this.id, required this.label});

  final String id;
  final String label;
}

/// Callback signature for `/` or `@` trigger detection in [PromptInput].
typedef PromptTriggerCallback = void Function(String trigger, String query);

/// Multiline composer for AI prompts with model selector, attachments, trigger detection, and
/// submit/stop action.
class PromptInput extends StatelessWidget {
  const PromptInput({
    super.key,
    required this.label,
    required this.value,
    this.placeholder,
    this.disabled = false,
    this.streaming = false,
    this.models = const [],
    this.model,
    this.attachments = const [],
    this.submitLabel,
    this.stopLabel,
    this.attachLabel,
    this.onChanged,
    this.onSubmit,
    this.onStop,
    this.onModelChanged,
    this.onAttach,
    this.onRemoveAttachment,
    this.onTrigger,
  });

  final String label;
  final String value;
  final String? placeholder;
  final bool disabled;
  final bool streaming;
  final List<PromptOption> models;
  final String? model;
  final List<PromptAttachment> attachments;
  final String? submitLabel;
  final String? stopLabel;
  final String? attachLabel;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmit;
  final VoidCallback? onStop;
  final ValueChanged<String>? onModelChanged;
  final VoidCallback? onAttach;
  final ValueChanged<String>? onRemoveAttachment;
  final PromptTriggerCallback? onTrigger;

  void _handleChanged(String next) {
    onChanged?.call(next);
    if (onTrigger != null) {
      final token = next.split(' ').last;
      if (token.startsWith('/') || token.startsWith('@')) {
        onTrigger!(token.substring(0, 1), token.substring(1));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final corner = BorderRadius.circular(theme.radius.md);

    return Container(
      padding: EdgeInsets.all(theme.space.s3),
      decoration: BoxDecoration(
        color: c.backgroundSurface,
        borderRadius: corner,
        border: Border.all(
          color: c.borderDefault,
          width: theme.border.widthThin,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: theme.space.s2,
        children: [
          if (attachments.isNotEmpty)
            Wrap(
              spacing: theme.space.s2,
              runSpacing: theme.space.s2,
              children: [
                for (final item in attachments)
                  Container(
                    padding: EdgeInsets.only(
                      left: theme.space.s2,
                      right: theme.space.s1,
                      top: theme.space.s1,
                      bottom: theme.space.s1,
                    ),
                    decoration: BoxDecoration(
                      color: c.backgroundBase,
                      borderRadius: BorderRadius.circular(theme.radius.full),
                      border: Border.all(
                        color: c.borderDefault,
                        width: theme.border.widthThin,
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      spacing: theme.space.s1,
                      children: [
                        Text(
                          item.label,
                          style: theme.text(
                            theme.typography.footnote,
                            c.textPrimary,
                          ),
                        ),
                        if (onRemoveAttachment != null)
                          IconButton(
                            icon: IconName.x,
                            label: labels.formatRemoveItem(item.label),
                            onPressed: disabled
                                ? null
                                : () => onRemoveAttachment!(item.id),
                            disabled: disabled,
                            variant: ButtonVariant.ghost,
                            size: ControlSize.sm,
                          ),
                      ],
                    ),
                  ),
              ],
            ),
          TextField(
            label: label,
            value: value,
            onChanged: _handleChanged,
            placeholder: placeholder,
            disabled: disabled,
            multiline: true,
            rows: 2,
            onSubmit: !streaming && !disabled && value.trim().isNotEmpty
                ? onSubmit
                : null,
          ),
          Row(
            spacing: theme.space.s2,
            children: [
              if (onAttach != null)
                IconButton(
                  icon: IconName.paperclip,
                  label: attachLabel ?? labels.attach,
                  onPressed: disabled ? null : onAttach,
                  disabled: disabled,
                  variant: ButtonVariant.ghost,
                  size: ControlSize.sm,
                ),
              if (models.isNotEmpty)
                Expanded(
                  child: Wrap(
                    spacing: theme.space.s1,
                    runSpacing: theme.space.s1,
                    children: [
                      for (final option in models)
                        Chip(
                          label: option.label,
                          onPressed: disabled
                              ? null
                              : () => onModelChanged?.call(option.value),
                          variant: ChipVariant.standard,
                          selected: option.value == model,
                          disabled: disabled,
                        ),
                    ],
                  ),
                )
              else
                const Spacer(),
              if (streaming)
                Button(
                  label: stopLabel ?? labels.stop,
                  onPressed: onStop,
                  variant: ButtonVariant.danger,
                  size: ControlSize.sm,
                  iconStart: IconName.square,
                  disabled: onStop == null,
                )
              else
                Button(
                  label: submitLabel ?? labels.send,
                  onPressed:
                      disabled || value.trim().isEmpty || onSubmit == null
                      ? null
                      : () => onSubmit!(value),
                  variant: ButtonVariant.primary,
                  size: ControlSize.sm,
                  iconStart: IconName.send,
                  disabled:
                      disabled || value.trim().isEmpty || onSubmit == null,
                ),
            ],
          ),
        ],
      ),
    );
  }
}
