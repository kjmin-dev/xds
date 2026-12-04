import '../../../acme_ui.dart';
import '../shared.dart';

class ToastSpecimen extends OverlaySpecimen {
  const ToastSpecimen({super.key, super.initiallyOpen});

  @override
  State<ToastSpecimen> createState() => _ToastSpecimenState();
}

class _ToastSpecimenState extends OverlaySpecimenState<ToastSpecimen> {
  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Button(label: 'Show toast', onPressed: show),
    Toast(
      open: open,
      onClose: close,
      message: 'Report saved.',
      duration: widget.initiallyOpen
          ? Duration.zero
          : const Duration(seconds: 4),
    ),
  ]);
}
