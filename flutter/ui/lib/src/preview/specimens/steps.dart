import '../../../acme_ui.dart';
import '../shared.dart';

class StepsSpecimen extends StatefulWidget {
  const StepsSpecimen({super.key});
  @override
  State<StepsSpecimen> createState() => _StepsSpecimenState();
}

class _StepsSpecimenState extends State<StepsSpecimen> {
  String? value = 'delivery';
  final items = const [
    StepItem(value: 'account', label: 'Account', completed: true),
    StepItem(
      value: 'delivery',
      label: 'Delivery',
      description: 'Choose an address',
    ),
    StepItem(value: 'payment', label: 'Payment', error: 'Payment required'),
    StepItem(value: 'review', label: 'Review', disabled: true),
  ];
  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Steps(
      label: 'Checkout',
      steps: items,
      value: value,
      onChanged: (next) => setState(() => value = next),
      layout: StepsLayout.horizontal,
    ),
    Steps(
      label: 'Vertical checkout',
      steps: items,
      value: value,
      onChanged: (next) => setState(() => value = next),
      layout: StepsLayout.vertical,
    ),
    const Steps(
      label: 'Completed flow',
      steps: [StepItem(value: 'done', label: 'Finished', completed: true)],
      value: null,
    ),
  ]);
}
