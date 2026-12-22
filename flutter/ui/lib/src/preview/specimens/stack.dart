import '../../../acme_ui.dart';
import '../shared.dart';

class StackSpecimen extends StatelessWidget {
  const StackSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    const Stack(
      layout: StackLayout.horizontal,
      gap: StackGap.sm,
      align: StackAlign.center,
      child: [
        Badge(label: 'Stack A', tone: BadgeTone.neutral),
        Badge(label: 'Stack B', tone: BadgeTone.accent),
        Badge(label: 'Stack C', tone: BadgeTone.success),
      ],
    ),
  ]);
}
