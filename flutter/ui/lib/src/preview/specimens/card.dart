import '../../../acme_ui.dart';
import '../shared.dart';

class CardSpecimen extends StatefulWidget {
  const CardSpecimen({super.key});

  @override
  State<CardSpecimen> createState() => _CardSpecimenState();
}

class _CardSpecimenState extends State<CardSpecimen> {
  bool enabled = true;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Card(
      title: 'Project files',
      description: 'Available offline.',
      child: Text('Last synced just now.'),
    ),
    Card(
      title: 'Pinned project',
      selected: enabled,
      onPressed: () => setState(() => enabled = !enabled),
      child: Text('Press to change selection.'),
    ),
    Card(
      flush: true,
      media: Thumbnail(alt: 'Blue and violet gradient', src: specimenPicture),
      title: 'Reference',
    ),
  ]);
}
