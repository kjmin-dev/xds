import '../../../acme_ui.dart';
import '../shared.dart';

class PopoverSpecimen extends OverlaySpecimen {
  const PopoverSpecimen({super.key, super.initiallyOpen});

  @override
  State<PopoverSpecimen> createState() => _PopoverSpecimenState();
}

class _PopoverSpecimenState extends OverlaySpecimenState<PopoverSpecimen> {
  @override
  Widget build(BuildContext context) => Popover(
    title: 'Share the report',
    open: open,
    onOpenChanged: (next) => next ? show() : close(),
    trigger: (show) =>
        Button(label: 'Share', iconStart: IconName.share2, onPressed: show),
    child: specimenColumn(context, [
      Text(
        'Everyone with the link can read the report. No one can change it.',
        variant: TextVariant.detail,
        tone: TextTone.secondary,
      ),
      Button(
        label: 'Copy the link',
        variant: ButtonVariant.primary,
        onPressed: close,
      ),
    ]),
  );
}
