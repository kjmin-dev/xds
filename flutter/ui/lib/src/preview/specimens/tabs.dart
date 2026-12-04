import '../../../acme_ui.dart';
import '../shared.dart';

class TabsSpecimen extends StatefulWidget {
  const TabsSpecimen({super.key});

  @override
  State<TabsSpecimen> createState() => _TabsSpecimenState();
}

class _TabsSpecimenState extends State<TabsSpecimen> {
  String selection = 'home';

  void choose(String value) => setState(() => selection = value);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Tabs(
      items: specimenChoices,
      value: selection,
      label: 'Sections',
      onChanged: choose,
    ),
    Tabs(
      items: specimenChoices,
      value: selection,
      label: 'Destinations',
      fullWidth: true,
      onChanged: choose,
    ),
  ]);
}
