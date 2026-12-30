import '../../../acme_ui.dart';
import '../shared.dart';

class CalendarSpecimen extends StatefulWidget {
  const CalendarSpecimen({super.key});

  @override
  State<CalendarSpecimen> createState() => _CalendarSpecimenState();
}

class _CalendarSpecimenState extends State<CalendarSpecimen> {
  DateTime? selected = DateTime(2026, 3, 10);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Calendar(
      label: 'Release date',
      value: selected,
      min: DateTime(2026, 3, 5),
      max: DateTime(2026, 4, 20),
      isDateUnavailable: (day) => day.weekday >= DateTime.saturday,
      onChanged: (date) => setState(() => selected = date),
    ),
  ]);
}
