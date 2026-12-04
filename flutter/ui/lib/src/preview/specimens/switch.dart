import '../../../acme_ui.dart';
import '../shared.dart';

class SwitchSpecimen extends StatefulWidget {
  const SwitchSpecimen({super.key});

  @override
  State<SwitchSpecimen> createState() => _SwitchSpecimenState();
}

class _SwitchSpecimenState extends State<SwitchSpecimen> {
  bool enabled = true;

  void toggle(bool value) => setState(() => enabled = value);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Switch(label: 'Notifications', checked: enabled, onChanged: toggle),
    Switch(
      label: 'Offline',
      checked: !enabled,
      onChanged: (value) => toggle(!value),
    ),
    Switch(label: 'Managed', checked: true, disabled: true, onChanged: toggle),
  ]);
}
