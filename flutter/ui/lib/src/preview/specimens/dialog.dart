import '../../../acme_ui.dart';
import '../shared.dart';

class DialogSpecimen extends OverlaySpecimen {
  const DialogSpecimen({super.key, super.initiallyOpen});

  @override
  State<DialogSpecimen> createState() => _DialogSpecimenState();
}

class _DialogSpecimenState extends OverlaySpecimenState<DialogSpecimen> {
  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Button(label: 'Open dialog', onPressed: show),
    Dialog(
      open: open,
      onClose: close,
      title: 'Delete report?',
      description: 'The report and its comments will be removed.',
      actions: [
        Button(label: 'Cancel', onPressed: close),
        Button(
          label: 'Delete',
          variant: ButtonVariant.danger,
          onPressed: close,
        ),
      ],
    ),
  ]);
}
