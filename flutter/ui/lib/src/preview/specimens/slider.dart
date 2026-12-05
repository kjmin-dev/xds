import '../../../acme_ui.dart';
import '../shared.dart';

class SliderSpecimen extends StatefulWidget {
  const SliderSpecimen({super.key});

  @override
  State<SliderSpecimen> createState() => _SliderSpecimenState();
}

class _SliderSpecimenState extends State<SliderSpecimen> {
  double volume = 40;
  SliderRange price = const SliderRange(20, 75);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Slider(
      label: 'Volume',
      value: volume,
      min: 0,
      max: 100,
      step: 5,
      showValue: true,
      onChanged: (v) => setState(() => volume = v),
    ),
    Slider.range(
      label: 'Price range',
      values: price,
      min: 0,
      max: 100,
      step: 5,
      showValue: true,
      onValuesChanged: (next) => setState(() => price = next),
    ),
    Slider(
      label: 'Managed volume',
      value: 60,
      min: 0,
      max: 100,
      step: 5,
      disabled: true,
      onChanged: (_) {},
    ),
  ]);
}
