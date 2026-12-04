import '../../../acme_ui.dart';
import '../shared.dart';

class TimePickerSpecimen extends StatefulWidget {
  const TimePickerSpecimen({super.key});

  @override
  State<TimePickerSpecimen> createState() => _TimePickerSpecimenState();
}

class _TimePickerSpecimenState extends State<TimePickerSpecimen> {
  String? reminderTime = '09:30';
  String? meetingTime;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    TimePicker(
      label: 'Reminder time',
      value: reminderTime,
      min: '08:00',
      max: '20:00',
      description: 'Every half hour, through the working day.',
      onChanged: (v) => setState(() => reminderTime = v),
    ),
    TimePicker(
      label: 'Meeting time',
      value: meetingTime,
      step: 15,
      placeholder: 'Choose a time',
      error: meetingTime == null ? 'Choose when the meeting starts.' : null,
      onChanged: (v) => setState(() => meetingTime = v),
    ),
    TimePicker(
      label: 'Locked time',
      value: '09:00',
      disabled: true,
      onChanged: (_) {},
    ),
  ]);
}
