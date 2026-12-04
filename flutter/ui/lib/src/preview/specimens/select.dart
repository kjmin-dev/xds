import '../../../acme_ui.dart';
import '../shared.dart';

class SelectSpecimen extends StatefulWidget {
  const SelectSpecimen({super.key, this.initiallyOpen = false});
  final bool initiallyOpen;

  @override
  State<SelectSpecimen> createState() => _SelectSpecimenState();
}

class _SelectSpecimenState extends State<SelectSpecimen> {
  String selection = 'home';
  Set<String> reminderDays = {'mon', 'thu'};

  void choose(String value) => setState(() => selection = value);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Select<String>(
      label: 'Folder',
      options: const [
        SelectOption(
          value: 'home',
          label: 'Inbox',
          description: 'Received recently',
        ),
        SelectOption(value: 'search', label: 'Drafts'),
      ],
      value: selection,
      onChanged: choose,
      defaultOpen: widget.initiallyOpen,
    ),
    Select<String>.multiple(
      label: 'Reminder days',
      placeholder: 'Choose days',
      description: 'Choose as many as you like.',
      options: const [
        SelectOption(value: 'mon', label: 'Monday'),
        SelectOption(value: 'tue', label: 'Tuesday'),
        SelectOption(value: 'wed', label: 'Wednesday'),
        SelectOption(value: 'thu', label: 'Thursday'),
        SelectOption(value: 'fri', label: 'Friday'),
      ],
      values: reminderDays,
      onValuesChanged: (days) => setState(() => reminderDays = days),
    ),
    Select<String>(
      label: 'Archive',
      options: const [SelectOption(value: 'home', label: 'Inbox')],
      value: selection,
      onChanged: choose,
      disabled: true,
    ),
  ]);
}
