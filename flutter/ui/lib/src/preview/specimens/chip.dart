import '../../../acme_ui.dart';
import '../shared.dart';

class ChipSpecimen extends StatefulWidget {
  const ChipSpecimen({super.key});

  @override
  State<ChipSpecimen> createState() => _ChipSpecimenState();
}

class _ChipSpecimenState extends State<ChipSpecimen> {
  bool enabled = true;

  void toggleSample() => setState(() => enabled = !enabled);

  @override
  Widget build(BuildContext context) => specimenWrap(context, [
    Chip(
      label: 'Favorites',
      iconStart: IconName.star,
      selected: enabled,
      onPressed: toggleSample,
    ),
    Chip(label: 'Recent', selected: !enabled, onPressed: toggleSample),
    Chip(label: 'Archived', disabled: true, onPressed: toggleSample),
  ]);
}
