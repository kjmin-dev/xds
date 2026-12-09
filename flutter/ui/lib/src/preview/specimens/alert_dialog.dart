import '../../../acme_ui.dart';
import '../shared.dart';

class AlertDialogSpecimen extends OverlaySpecimen {
  const AlertDialogSpecimen({super.key, super.initiallyOpen});

  @override
  State<AlertDialogSpecimen> createState() => _AlertDialogSpecimenState();
}

class _AlertDialogSpecimenState
    extends OverlaySpecimenState<AlertDialogSpecimen> {
  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Button(
      label: 'Delete workspace',
      variant: ButtonVariant.danger,
      onPressed: show,
    ),
    AlertDialog(
      open: open,
      title: 'Delete workspace?',
      description: 'This removes all projects and cannot be undone.',
      tone: AlertDialogTone.danger,
      confirmLabel: 'Delete',
      onCancel: close,
      onConfirm: close,
      onOpenChanged: (next) {
        if (!next) close();
      },
    ),
  ]);
}
