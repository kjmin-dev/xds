import '../../../acme_ui.dart';
import '../shared.dart';

class ReasoningSpecimen extends StatelessWidget {
  const ReasoningSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    Reasoning(
      summary: 'Checked token schemas and contrast pairs',
      durationMs: 1420,
      defaultOpen: true,
      steps: [
        ReasoningStep(
          id: 's1',
          label: 'Inspect color.light.json',
          status: ReasoningStepStatus.done,
        ),
        ReasoningStep(
          id: 's2',
          label: 'Verify WCAG AA contrast',
          detail: 'All pairs pass',
          status: ReasoningStepStatus.done,
        ),
      ],
    ),
  ]);
}
