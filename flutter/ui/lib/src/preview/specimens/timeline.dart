import '../../../acme_ui.dart';
import '../shared.dart';

const _events = [
  TimelineItem(
    id: 'build',
    title: 'Build succeeded',
    description: 'Compiled release artifacts for web and mobile.',
    timestamp: '09:14',
    tone: TimelineTone.success,
  ),
  TimelineItem(
    id: 'review',
    title: 'Design review',
    description: 'Verified contrast and token coverage.',
    timestamp: '10:02',
    tone: TimelineTone.accent,
  ),
  TimelineItem(
    id: 'alert',
    title: 'Latency warning',
    description: 'p99 spiked briefly in ap-northeast-2.',
    timestamp: '11:30',
    tone: TimelineTone.warning,
  ),
];

class TimelineSpecimen extends StatelessWidget {
  const TimelineSpecimen({super.key});

  @override
  Widget build(BuildContext context) =>
      specimenColumn(context, const [Timeline(items: _events)]);
}
