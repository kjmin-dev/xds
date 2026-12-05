import '../../../acme_ui.dart';
import '../shared.dart';

class NumberFieldSpecimen extends StatefulWidget {
  const NumberFieldSpecimen({super.key});
  @override
  State<NumberFieldSpecimen> createState() => _NumberFieldSpecimenState();
}

class _NumberFieldSpecimenState extends State<NumberFieldSpecimen> {
  double? value = 2;
  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    NumberField(
      label: 'Quantity',
      value: value,
      onChanged: (next) => setState(() => value = next),
      min: 0,
      max: 10,
      step: 0.5,
      description: 'Up to ten, in half steps.',
    ),
    NumberField(
      label: 'Adjustment',
      value: -1.5,
      onChanged: (_) {},
      locale: 'de-DE',
      error: 'Review this adjustment.',
    ),
    NumberField(
      label: 'Locked quantity',
      value: 3,
      onChanged: (_) {},
      disabled: true,
    ),
  ]);
}
