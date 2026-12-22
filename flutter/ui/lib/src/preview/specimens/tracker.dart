import '../../../acme_ui.dart';
import '../shared.dart';

const _uptime = [
  TrackerSegment(
    id: '1',
    tone: TrackerTone.success,
    label: 'Day 1: Operational',
  ),
  TrackerSegment(
    id: '2',
    tone: TrackerTone.success,
    label: 'Day 2: Operational',
  ),
  TrackerSegment(id: '3', tone: TrackerTone.warning, label: 'Day 3: Degraded'),
  TrackerSegment(
    id: '4',
    tone: TrackerTone.success,
    label: 'Day 4: Operational',
  ),
  TrackerSegment(id: '5', tone: TrackerTone.danger, label: 'Day 5: Outage'),
  TrackerSegment(id: '6', tone: TrackerTone.info, label: 'Day 6: Maintenance'),
  TrackerSegment(id: '7', tone: TrackerTone.empty, label: 'Day 7: No data'),
];

class TrackerSpecimen extends StatelessWidget {
  const TrackerSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    Tracker(
      label: 'Service uptime small',
      segments: _uptime,
      size: TrackerSize.sm,
    ),
    Tracker(
      label: 'Service uptime medium',
      segments: _uptime,
      size: TrackerSize.md,
    ),
    Tracker(
      label: 'Service uptime large',
      segments: _uptime,
      size: TrackerSize.lg,
    ),
  ]);
}
