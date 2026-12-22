import '../../../acme_ui.dart';
import '../shared.dart';

class TourSpecimen extends StatefulWidget {
  const TourSpecimen({super.key});

  @override
  State<TourSpecimen> createState() => _TourSpecimenState();
}

class _TourSpecimenState extends State<TourSpecimen> {
  bool _open = true;
  int _step = 0;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Tour(
      open: _open,
      steps: const [
        TourStep(
          id: 't1',
          title: 'Welcome to XDS',
          description: 'One token source across every platform.',
        ),
        TourStep(
          id: 't2',
          title: 'Theme & Contrast',
          description: 'Toggle dark mode and more contrast anytime.',
        ),
      ],
      currentStep: _step,
      onStepChanged: (s) => setState(() => _step = s),
      onOpenChanged: (open) => setState(() => _open = open),
      onComplete: () => setState(() => _step = 0),
    ),
  ]);
}
