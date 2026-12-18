import '../../../acme_ui.dart';
import '../shared.dart';

class StatusDotSpecimen extends StatelessWidget {
  const StatusDotSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenWrap(context, const [
    StatusDot(
      tone: StatusDotTone.neutral,
      size: StatusDotSize.sm,
      label: 'Idle',
    ),
    StatusDot(
      tone: StatusDotTone.accent,
      size: StatusDotSize.md,
      label: 'Syncing',
    ),
    StatusDot(
      tone: StatusDotTone.success,
      size: StatusDotSize.md,
      pulse: true,
      label: 'Online',
    ),
    StatusDot(
      tone: StatusDotTone.warning,
      size: StatusDotSize.md,
      label: 'Degraded',
    ),
    StatusDot(
      tone: StatusDotTone.danger,
      size: StatusDotSize.lg,
      label: 'Offline',
    ),
  ]);
}
