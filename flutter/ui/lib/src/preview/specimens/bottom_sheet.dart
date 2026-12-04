import '../../../acme_ui.dart';
import '../shared.dart';

class BottomSheetSpecimen extends OverlaySpecimen {
  const BottomSheetSpecimen({super.key, super.initiallyOpen});

  @override
  State<BottomSheetSpecimen> createState() => _BottomSheetSpecimenState();
}

class _BottomSheetSpecimenState
    extends OverlaySpecimenState<BottomSheetSpecimen> {
  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Button(label: 'Open a bottom sheet', onPressed: show),
    BottomSheet(
      open: open,
      onClose: close,
      title: 'Share report',
      child: specimenColumn(context, [
        Text('Anyone with the link can read it.', tone: TextTone.secondary),
        Button(
          label: 'Copy link',
          variant: ButtonVariant.primary,
          onPressed: close,
        ),
        Button(label: 'Cancel', onPressed: close),
      ]),
    ),
  ]);
}
