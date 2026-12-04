import '../../../acme_ui.dart';
import '../shared.dart';

class SegmentedControlSpecimen extends StatefulWidget {
  const SegmentedControlSpecimen({super.key});

  @override
  State<SegmentedControlSpecimen> createState() =>
      _SegmentedControlSpecimenState();
}

class _SegmentedControlSpecimenState extends State<SegmentedControlSpecimen> {
  String selection = 'home';

  void choose(String value) => setState(() => selection = value);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    SegmentedControl(
      options: specimenChoices,
      value: selection,
      onChanged: choose,
    ),
    SegmentedControl(
      options: specimenChoices,
      value: selection,
      onChanged: choose,
      fullWidth: true,
    ),
  ]);
}
