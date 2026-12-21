import '../../../acme_ui.dart';
import '../shared.dart';

class SwipeableRowSpecimen extends StatelessWidget {
  const SwipeableRowSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    SwipeableRow(
      label: 'Inbox message',
      leadingActions: const [
        SwipeAction(
          id: 'pin',
          label: 'Pin',
          icon: IconName.bookmark,
          tone: SwipeActionTone.accent,
        ),
      ],
      trailingActions: const [
        SwipeAction(
          id: 'delete',
          label: 'Delete',
          icon: IconName.x,
          tone: SwipeActionTone.danger,
        ),
      ],
      onAction: (_) {},
      child: const Text(
        'Swipe left or right for actions',
        variant: TextVariant.body,
        tone: TextTone.primary,
      ),
    ),
  ]);
}
