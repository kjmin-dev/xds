import 'package:flutter/widgets.dart';

import 'button.dart';
import 'defaults.dart';
import 'labels.dart';
import 'modals.dart';

enum AlertDialogTone { standard, danger }

/// A confirmation dialog that requires an explicit confirm or cancel decision.
class AlertDialog extends StatelessWidget {
  const AlertDialog({
    super.key,
    required this.open,
    required this.title,
    this.description,
    this.tone,
    this.confirmLabel,
    this.cancelLabel,
    this.loading = false,
    this.onConfirm,
    this.onCancel,
    this.onOpenChanged,
  });

  final bool open;
  final String title;
  final String? description;
  final AlertDialogTone? tone;
  final String? confirmLabel;
  final String? cancelLabel;
  final bool loading;
  final VoidCallback? onConfirm;
  final VoidCallback? onCancel;
  final ValueChanged<bool>? onOpenChanged;

  @override
  Widget build(BuildContext context) {
    final labels = Labels.of(context);
    final resolvedTone =
        tone ??
        Defaults.of(context).alertDialog.tone ??
        AlertDialogTone.standard;

    void handleCancel() {
      if (loading) return;
      onCancel?.call();
      onOpenChanged?.call(false);
    }

    return Dialog(
      open: open,
      title: title,
      description: description,
      dismissible: false,
      onClose: handleCancel,
      actions: [
        Button(
          label: cancelLabel ?? labels.cancel,
          variant: ButtonVariant.secondary,
          disabled: loading,
          onPressed: handleCancel,
        ),
        Button(
          label: confirmLabel ?? labels.confirm,
          variant: resolvedTone == AlertDialogTone.danger
              ? ButtonVariant.danger
              : ButtonVariant.primary,
          loading: loading,
          onPressed: () => onConfirm?.call(),
        ),
      ],
    );
  }
}
