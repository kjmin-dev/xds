import '../../../acme_ui.dart';
import '../shared.dart';

class ListRowSpecimen extends StatefulWidget {
  const ListRowSpecimen({super.key});

  @override
  State<ListRowSpecimen> createState() => _ListRowSpecimenState();
}

class _ListRowSpecimenState extends State<ListRowSpecimen> {
  bool enabled = true;

  void toggleSample() => setState(() => enabled = !enabled);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    ListRow(
      title: 'Downloads',
      description: 'Saved on this device',
      leading: Icon(IconName.download),
      chevron: true,
      onPressed: toggleSample,
    ),
    ListRow(
      title: 'Recent',
      leading: Icon(IconName.clock),
      selected: enabled,
      compact: true,
      onPressed: toggleSample,
    ),
    ListRow(title: 'Archived', disabled: true, onPressed: toggleSample),
  ]);
}
