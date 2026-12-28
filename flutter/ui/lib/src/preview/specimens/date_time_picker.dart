import '../../../acme_ui.dart';
import '../shared.dart';

class DateTimePickerSpecimen extends StatefulWidget {
  const DateTimePickerSpecimen({super.key});

  @override
  State<DateTimePickerSpecimen> createState() => _DateTimePickerSpecimenState();
}

class _DateTimePickerSpecimenState extends State<DateTimePickerSpecimen> {
  String value = '2026-03-10T09:30';

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    DateTimePicker(
      label: 'Publish window',
      value: value,
      description: 'Scheduled in your local time zone.',
      onValueChanged: (next) => setState(() => value = next),
      clearable: true,
      onClear: () => setState(() => value = ''),
    ),
  ]);
}
