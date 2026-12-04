import '../../../acme_ui.dart';
import '../shared.dart';

class ComboboxSpecimen extends StatefulWidget {
  const ComboboxSpecimen({super.key});

  @override
  State<ComboboxSpecimen> createState() => _ComboboxSpecimenState();
}

class _ComboboxSpecimenState extends State<ComboboxSpecimen> {
  String city = 'lisbon';

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Combobox<String>(
      label: 'City',
      placeholder: 'Search cities',
      description: 'Type a few letters to find it.',
      options: const [
        SelectOption(value: 'berlin', label: 'Berlin'),
        SelectOption(value: 'busan', label: 'Busan'),
        SelectOption(value: 'lisbon', label: 'Lisbon'),
        SelectOption(value: 'melbourne', label: 'Melbourne'),
        SelectOption(value: 'osaka', label: 'Osaka'),
        SelectOption(value: 'sao-paulo', label: 'São Paulo'),
        SelectOption(value: 'seoul', label: 'Seoul'),
        SelectOption(value: 'toronto', label: 'Toronto'),
      ],
      value: city,
      onChanged: (next) => setState(() => city = next),
    ),
  ]);
}
