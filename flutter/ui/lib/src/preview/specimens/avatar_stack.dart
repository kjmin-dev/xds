import '../../../acme_ui.dart';
import '../shared.dart';

class AvatarStackSpecimen extends StatelessWidget {
  const AvatarStackSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final size in AvatarSize.values)
      AvatarStack(
        people: [
          AvatarPerson('Ada Lovelace'),
          AvatarPerson('Grace Hopper'),
          AvatarPerson('Alan Turing'),
          AvatarPerson('Katherine Johnson'),
        ],
        size: size,
        max: 3,
        label: 'Project members',
      ),
  ]);
}
