import '../../../acme_ui.dart';
import '../shared.dart';

class CheckboxGroupSpecimen extends StatefulWidget {
  const CheckboxGroupSpecimen({super.key});
  @override
  State<CheckboxGroupSpecimen> createState() => _CheckboxGroupSpecimenState();
}

class _CheckboxGroupSpecimenState extends State<CheckboxGroupSpecimen> {
  List<String> values = ['email'];
  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    CheckboxGroup(
      label: 'Updates',
      options: const [
        ChoiceOption('email', 'Email', description: 'Weekly summary'),
        ChoiceOption('sms', 'SMS'),
        ChoiceOption('push', 'Push', disabled: true),
      ],
      values: values,
      onChanged: (next) => setState(() => values = next),
      description: 'Choose your channels.',
    ),
    CheckboxGroup(
      label: 'Required choices',
      options: const [ChoiceOption('email', 'Email')],
      values: const <String>[],
      onChanged: (_) {},
      error: 'Choose at least one channel.',
    ),
    CheckboxGroup(
      label: 'Managed choices',
      options: const [ChoiceOption('email', 'Email')],
      values: const ['email'],
      onChanged: (_) {},
      disabled: true,
    ),
  ]);
}
