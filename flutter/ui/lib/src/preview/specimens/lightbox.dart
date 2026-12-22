import '../../../acme_ui.dart';
import '../shared.dart';

class LightboxSpecimen extends OverlaySpecimen {
  const LightboxSpecimen({super.key, super.initiallyOpen});

  @override
  State<LightboxSpecimen> createState() => _LightboxSpecimenState();
}

class _LightboxSpecimenState extends OverlaySpecimenState<LightboxSpecimen> {
  int _index = 0;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Align(
      alignment: AlignmentDirectional.centerStart,
      child: Button(label: 'Open the pictures', onPressed: show),
    ),
    Lightbox(
      open: open,
      // Without an address each is a placeholder, the same with and without a network.
      items: const [
        LightboxItem(
          id: 'harbor',
          alt: 'A harbor at dusk',
          caption: 'The harbor, from the north pier',
        ),
        LightboxItem(
          id: 'market',
          alt: 'A market street',
          caption: 'The market on a Saturday',
        ),
        LightboxItem(id: 'hill', alt: 'A hill in fog'),
      ],
      index: _index,
      onIndexChanged: (index) => setState(() => _index = index),
      onOpenChanged: (next) => setState(() => open = next),
    ),
  ]);
}
