import '../../../acme_ui.dart';
import '../shared.dart';

class ButtonSpecimen extends StatefulWidget {
  const ButtonSpecimen({super.key});

  @override
  State<ButtonSpecimen> createState() => _ButtonSpecimenState();
}

class _ButtonSpecimenState extends State<ButtonSpecimen> {
  bool enabled = true;

  void toggleSample() => setState(() => enabled = !enabled);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final variant in ButtonVariant.values)
      specimenWrap(context, [
        for (final size in ControlSize.values)
          Button(
            label: variant.name,
            size: size,
            variant: variant,
            onPressed: toggleSample,
          ),
      ]),
    specimenWrap(context, [
      Button(label: 'Disabled', disabled: true, onPressed: toggleSample),
      Button(label: 'Saving', loading: true, onPressed: toggleSample),
      Button(
        label: 'Saved',
        iconStart: IconName.bookmark,
        selected: enabled,
        onPressed: toggleSample,
      ),
    ]),
    Button(
      label: 'Continue',
      fullWidth: true,
      iconEnd: IconName.arrowRight,
      onPressed: toggleSample,
    ),
  ]);
}
