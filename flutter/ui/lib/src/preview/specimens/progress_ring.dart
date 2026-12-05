import '../../../acme_ui.dart';
import '../shared.dart';

class ProgressRingSpecimen extends StatelessWidget {
  const ProgressRingSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenWrap(context, const [
    ProgressRing(
      value: 0.35,
      label: 'Syncing',
      size: ProgressRingSize.sm,
      showValue: true,
    ),
    ProgressRing(
      value: 0.68,
      label: 'Uploading',
      size: ProgressRingSize.md,
      showValue: true,
    ),
    ProgressRing(
      value: 1,
      label: 'Complete',
      size: ProgressRingSize.lg,
      showValue: true,
    ),
    ProgressRing(value: 0.25, label: 'Queued', size: ProgressRingSize.md),
  ]);
}
