import '../../../acme_ui.dart';
import '../shared.dart';

class NativeSelectSpecimen extends StatefulWidget {
  const NativeSelectSpecimen({super.key});

  @override
  State<NativeSelectSpecimen> createState() => _NativeSelectSpecimenState();
}

class _NativeSelectSpecimenState extends State<NativeSelectSpecimen> {
  String? _value = 'kr';

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    NativeSelect(
      label: 'Region',
      options: const [
        NativeSelectOption(value: 'us', label: 'United States'),
        NativeSelectOption(value: 'kr', label: 'South Korea'),
        NativeSelectOption(value: 'jp', label: 'Japan'),
      ],
      value: _value,
      placeholder: 'Choose region',
      onChanged: (v) => setState(() => _value = v),
    ),
  ]);
}
