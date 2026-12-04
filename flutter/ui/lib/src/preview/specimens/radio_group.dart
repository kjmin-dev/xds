import '../../../acme_ui.dart';
import '../shared.dart';

class RadioGroupSpecimen extends StatefulWidget {
  const RadioGroupSpecimen({super.key});

  @override
  State<RadioGroupSpecimen> createState() => _RadioGroupSpecimenState();
}

class _RadioGroupSpecimenState extends State<RadioGroupSpecimen> {
  String selection = 'home';

  void choose(String value) => setState(() => selection = value);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    RadioGroup(
      label: 'Start page',
      options: specimenChoices,
      value: selection,
      onChanged: choose,
    ),
    RadioGroup(
      label: 'Managed preference',
      options: specimenChoices,
      value: selection,
      onChanged: choose,
      disabled: true,
    ),
  ]);
}
