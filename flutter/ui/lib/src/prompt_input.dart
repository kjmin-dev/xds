import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart';
import 'fields.dart';
import 'labels.dart';
import 'menus.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';
import 'tokens/types.dart';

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
/// submit/stop action. It grows with its text from two lines to eight, then scrolls.
///
/// With a pointer, Enter calls [onSubmit] and Shift+Enter starts a line; on touch, Enter starts a
/// line. [onTrigger] is called as `@` or `/` starts the word before the caret, with what is typed
/// after it.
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

  static final _trigger = RegExp(r'(?:^|\s)([@/])(\S*)$');

  void _edited(TextEditingValue edit) {
    final caret = edit.selection.isValid
        ? edit.selection.extentOffset
        : edit.text.length;
    final word = _trigger.firstMatch(edit.text.substring(0, caret));
    if (word != null) onTrigger?.call(word[1]!, word[2]!);
  }

  bool _canSubmit(String text) =>
      !disabled && !streaming && onSubmit != null && text.trim().isNotEmpty;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final corner = BorderRadius.circular(theme.radius.md);
    final chosen = models.where((option) => option.value == model).firstOrNull;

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
                    padding: EdgeInsetsDirectional.only(start: theme.space.s3),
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
                        Flexible(
                          child: Text(
                            item.label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.text(
                              theme.typography.footnote,
                              c.textPrimary,
                            ),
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
          FieldFrame(
            label: label,
            child: FieldInput(
              label: label,
              value: value,
              onChanged: (text) => onChanged?.call(text),
              onEdited: _edited,
              onEnter: theme.input == Input.pointer
                  ? (text) {
                      if (_canSubmit(text)) onSubmit!(text);
                    }
                  : null,
              placeholder: placeholder,
              disabled: disabled,
              rows: 2,
              maxRows: 8,
            ),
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
              Expanded(
                child: models.isEmpty
                    ? const SizedBox.shrink()
                    : Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: Menu(
                          label: labels.model,
                          items: [
                            for (final option in models)
                              MenuItem(
                                label: option.label,
                                selected: option.value == model,
                                onSelected: () =>
                                    onModelChanged?.call(option.value),
                              ),
                          ],
                          trigger: (open) {
                            final off = disabled || onModelChanged == null;
                            return Semantics(
                              label: [labels.model, ?chosen?.label].join(', '),
                              button: true,
                              enabled: !off,
                              onTap: off ? null : open,
                              excludeSemantics: true,
                              child: Button(
                                label: chosen?.label ?? labels.model,
                                onPressed: off ? null : open,
                                disabled: off,
                                variant: ButtonVariant.ghost,
                                size: ControlSize.sm,
                                iconEnd: IconName.chevronDown,
                              ),
                            );
                          },
                        ),
                      ),
              ),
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
                  onPressed: _canSubmit(value) ? () => onSubmit!(value) : null,
                  variant: ButtonVariant.primary,
                  size: ControlSize.sm,
                  iconStart: IconName.send,
                  disabled: !_canSubmit(value),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
