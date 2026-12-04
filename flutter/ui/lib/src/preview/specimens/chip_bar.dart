import '../../../acme_ui.dart';

class ChipBarSpecimen extends StatefulWidget {
  const ChipBarSpecimen({super.key});

  @override
  State<ChipBarSpecimen> createState() => _ChipBarSpecimenState();
}

class _ChipBarSpecimenState extends State<ChipBarSpecimen> {
  String selection = 'home';

  @override
  Widget build(BuildContext context) => ChipBar(
    label: 'Collections',
    children: [
      for (final item in ['home', 'search', 'profile', 'archive'])
        Chip(
          label: item,
          selected: item == selection,
          onPressed: () => setState(() => selection = item),
        ),
    ],
  );
}
