import '../../../acme_ui.dart';
import '../shared.dart';

class LightboxSpecimen extends StatefulWidget {
  const LightboxSpecimen({super.key, this.initiallyOpen = false});
  final bool initiallyOpen;

  @override
  State<LightboxSpecimen> createState() => _LightboxSpecimenState();
}

class _LightboxSpecimenState extends State<LightboxSpecimen> {
  late bool _open = widget.initiallyOpen;
  int _index = 0;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Button(
      label: 'Open Lightbox',
      onPressed: () => setState(() => _open = true),
      variant: ButtonVariant.secondary,
      size: ControlSize.sm,
    ),
    Lightbox(
      open: _open,
      items: const [
        LightboxItem(
          id: 'l1',
          src: '',
          alt: 'Placeholder preview',
          caption: 'Sample media item 1',
        ),
        LightboxItem(
          id: 'l2',
          src: '',
          alt: 'Second preview',
          caption: 'Sample media item 2',
        ),
      ],
      index: _index,
      onIndexChanged: (i) => setState(() => _index = i),
      onOpenChanged: (open) => setState(() => _open = open),
    ),
  ]);
}
