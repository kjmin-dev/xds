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
        WheelOption(value: 'xs', label: 'Dense'),
        WheelOption(value: 'sm', label: 'Compact'),
        WheelOption(value: 'md', label: 'Comfortable'),
        WheelOption(value: 'lg', label: 'Spacious', disabled: true),
        WheelOption(value: 'xl', label: 'Roomy'),
        WheelOption(value: 'auto', label: 'By the screen'),
      ],
      value: _value,
      onChanged: (v) => setState(() => _value = v),
    ),
  ]);
}
