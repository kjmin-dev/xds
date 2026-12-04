import '../../../acme_ui.dart';
import '../shared.dart';

class BadgeSpecimen extends StatelessWidget {
  const BadgeSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenWrap(context, [
    for (final tone in BadgeTone.values) Badge(label: tone.name, tone: tone),
    Badge(label: 'Active', dot: true),
    Badge(label: 'Saved', icon: IconName.check),
  ]);
}
