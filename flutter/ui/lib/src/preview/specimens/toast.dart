import '../../../acme_ui.dart';
import '../shared.dart';

class ToastSpecimen extends OverlaySpecimen {
  const ToastSpecimen({super.key, super.initiallyOpen});

  @override
  State<ToastSpecimen> createState() => _ToastSpecimenState();
}

class _ToastSpecimenState extends OverlaySpecimenState<ToastSpecimen> {
  ToastTone tone = ToastTone.neutral;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final each in ToastTone.values)
      Button(
        label: each == ToastTone.neutral ? 'Show toast' : each.name,
        size: each == ToastTone.neutral ? ControlSize.md : ControlSize.sm,
        onPressed: () {
          tone = each;
          show();
        },
      ),
    Toast(
      open: open,
      onClose: close,
      message: 'Report saved.',
      tone: tone,
      duration: widget.initiallyOpen
          ? Duration.zero
          : const Duration(seconds: 4),
    ),
  ]);
}
