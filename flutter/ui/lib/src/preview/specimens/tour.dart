import '../../../acme_ui.dart';
import '../shared.dart';

class TourSpecimen extends OverlaySpecimen {
  const TourSpecimen({super.key, super.initiallyOpen});

  @override
  State<TourSpecimen> createState() => _TourSpecimenState();
}

class _TourSpecimenState extends OverlaySpecimenState<TourSpecimen> {
  int _step = 0;
  bool _alerts = true;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    specimenWrap(context, [
      TourTarget(
        name: 'preview-start',
        child: Button(
          label: 'Start the tour',
          onPressed: () => setState(() {
            _step = 0;
            open = true;
          }),
        ),
      ),
      TourTarget(
        name: 'preview-alerts',
        child: Switch(
          label: 'Alerts',
          checked: _alerts,
          onChanged: (on) => setState(() => _alerts = on),
        ),
      ),
    ]),
    Tour(
      open: open,
      steps: const [
        TourStep(
          id: 'start',
          title: 'Come back any time',
          description: 'This button starts the tour again.',
          target: 'preview-start',
        ),
        TourStep(
          id: 'alerts',
          title: 'Choose what you hear about',
          description: 'Turn the alerts off and nothing makes a sound.',
          target: 'preview-alerts',
        ),
        TourStep(
          id: 'done',
          title: 'That is all',
          description: 'A step without a target is in the middle.',
        ),
      ],
      currentStep: _step,
      onStepChanged: (step) => setState(() => _step = step),
      onOpenChanged: (next) => setState(() => open = next),
    ),
  ]);
}
