import '../../../acme_ui.dart';
import '../shared.dart';

class WheelPickerSpecimen extends StatefulWidget {
  const WheelPickerSpecimen({super.key});

  @override
  State<WheelPickerSpecimen> createState() => _WheelPickerSpecimenState();
}

class _WheelPickerSpecimenState extends State<WheelPickerSpecimen> {
  String _value = 'md';

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    WheelPicker(
      label: 'Density',
      options: const [
        WheelOption(value: 'sm', label: 'Compact'),
        WheelOption(value: 'md', label: 'Comfortable'),
        WheelOption(value: 'lg', label: 'Spacious'),
      ],
      value: _value,
      onChanged: (v) => setState(() => _value = v),
    ),
  ]);
}
