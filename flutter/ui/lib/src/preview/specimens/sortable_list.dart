import '../../../acme_ui.dart';
import '../shared.dart';

class SortableListSpecimen extends StatefulWidget {
  const SortableListSpecimen({super.key});

  @override
  State<SortableListSpecimen> createState() => _SortableListSpecimenState();
}

class _SortableListSpecimenState extends State<SortableListSpecimen> {
  static const _lookup = {
    '1': SortableListItem(
      id: '1',
      label: 'Design tokens',
      description: 'Single source of truth',
    ),
    '2': SortableListItem(
      id: '2',
      label: 'Component contract',
      description: '11 client targets',
    ),
    '3': SortableListItem(
      id: '3',
      label: 'Visual regression',
      description: 'Light and dark previews',
    ),
    '4': SortableListItem(
      id: '4',
      label: 'Release',
      description: 'Always the last of these four',
      disabled: true,
    ),
    '5': SortableListItem(id: '5', label: 'Announcement'),
  };

  List<String> _ids = const ['1', '2', '3', '4', '5'];

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    SortableList(
      label: 'Priority queue',
      items: [for (final id in _ids) _lookup[id]!],
      onReorder: (ids) => setState(() => _ids = ids),
    ),
  ]);
}
