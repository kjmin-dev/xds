import '../../../acme_ui.dart';
import '../shared.dart';

class TabBarSpecimen extends StatefulWidget {
  const TabBarSpecimen({super.key});

  @override
  State<TabBarSpecimen> createState() => _TabBarSpecimenState();
}

class _TabBarSpecimenState extends State<TabBarSpecimen> {
  String selection = 'home';

  @override
  Widget build(BuildContext context) => TabBar<String>(
    items: previewTabs,
    value: selection,
    onChanged: (value) => setState(() => selection = value),
  );
}
