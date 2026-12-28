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
  String? room = 'maple';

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
    // The rooms of a building by floor, one of them closed.
    Select<String>(
      label: 'Meeting room',
      placeholder: 'Choose a room',
      options: const [
        SelectOption(value: 'maple', label: 'Maple', group: 'First floor'),
        SelectOption(
          value: 'cedar',
          label: 'Cedar',
          description: 'Closed for repairs',
          disabled: true,
          group: 'First floor',
        ),
        SelectOption(value: 'birch', label: 'Birch', group: 'Second floor'),
        SelectOption(value: 'elm', label: 'Elm', group: 'Second floor'),
      ],
      value: room,
      onChanged: (value) => setState(() => room = value),
      clearable: true,
      onClear: () => setState(() => room = null),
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
