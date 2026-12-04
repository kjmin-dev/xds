import '../../../acme_ui.dart';
import '../shared.dart';

class CheckboxSpecimen extends StatefulWidget {
  const CheckboxSpecimen({super.key});

  @override
  State<CheckboxSpecimen> createState() => _CheckboxSpecimenState();
}

class _CheckboxSpecimenState extends State<CheckboxSpecimen> {
  bool enabled = true;

  void toggle(bool value) => setState(() => enabled = value);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Checkbox(
      label: 'Remember this device',
      checked: enabled,
      onChanged: toggle,
    ),
    Checkbox(
      label: 'Sync settings',
      checked: !enabled,
      onChanged: (value) => toggle(!value),
    ),
    Checkbox(
      label: 'Some selected',
      checked: false,
      indeterminate: true,
      onChanged: (_) {},
    ),
    Checkbox(
      label: 'Required',
      checked: true,
      disabled: true,
      onChanged: toggle,
    ),
  ]);
}
