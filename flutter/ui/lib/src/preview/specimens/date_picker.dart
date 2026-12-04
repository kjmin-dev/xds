import '../../../acme_ui.dart';
import '../shared.dart';

class DatePickerSpecimen extends StatefulWidget {
  const DatePickerSpecimen({super.key, this.initiallyOpen = false});
  final bool initiallyOpen;

  @override
  State<DatePickerSpecimen> createState() => _DatePickerSpecimenState();
}

class _DatePickerSpecimenState extends State<DatePickerSpecimen> {
  DateTime? due = DateTime(2026, 3, 10);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    DatePicker(
      label: 'Due date',
      value: due,
      min: DateTime(2026, 3, 5),
      max: DateTime(2026, 4, 20),
      onChanged: (v) => setState(() => due = v),
      defaultOpen: widget.initiallyOpen,
    ),
    DatePicker(
      label: 'Reminder',
      placeholder: 'Choose a date',
      disabled: true,
      onChanged: (_) {},
    ),
  ]);
}
