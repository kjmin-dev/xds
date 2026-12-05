import '../../../acme_ui.dart';
import '../shared.dart';

class ColorPickerSpecimen extends StatefulWidget {
  const ColorPickerSpecimen({super.key});
  @override
  State<ColorPickerSpecimen> createState() => _Specimen();
}

class _Specimen extends State<ColorPickerSpecimen> {
  String color = '#3366CC';
  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    ColorPicker(
      label: 'Accent color',
      value: color,
      swatches: const ['#3366CC', '#EB6500', '#FFF', '#000'],
      description: 'Used for report highlights.',
      onChanged: (v) => setState(() => color = v),
    ),
    const ColorPicker(label: 'Locked color', value: '#663399', disabled: true),
  ]);
}
