import '../../../acme_ui.dart';
import '../shared.dart';

class FieldsetSpecimen extends StatelessWidget {
  const FieldsetSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Fieldset(
      legend: 'Notification defaults',
      description: 'Choose how release updates reach your team.',
      child: Checkbox(checked: true, label: 'Email digest', onChanged: (_) {}),
    ),
  ]);
}
