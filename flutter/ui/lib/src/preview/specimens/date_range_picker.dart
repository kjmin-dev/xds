import '../../../acme_ui.dart';
import '../shared.dart';

class DateRangePickerSpecimen extends StatefulWidget {
  const DateRangePickerSpecimen({super.key, this.initiallyOpen = false});
  final bool initiallyOpen;

  @override
  State<DateRangePickerSpecimen> createState() =>
      _DateRangePickerSpecimenState();
}

class _DateRangePickerSpecimenState extends State<DateRangePickerSpecimen> {
  DateRange? stay = DateRange(
    start: DateTime(2026, 3, 10),
    end: DateTime(2026, 3, 14),
  );
  DateRange? leave;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    DateRangePicker(
      label: 'Stay',
      value: stay,
      min: DateTime(2026, 3, 5),
      max: DateTime(2026, 4, 20),
      onChanged: (v) => setState(() => stay = v),
      defaultOpen: widget.initiallyOpen,
    ),
    DateRangePicker(
      label: 'Leave',
      value: leave,
      placeholder: 'Choose dates',
      description: 'Choose between two and seven days.',
      minLength: 2,
      maxLength: 7,
      onChanged: (v) => setState(() => leave = v),
    ),
  ]);
}
