import '../../../acme_ui.dart';
import '../shared.dart';

class AvatarSpecimen extends StatelessWidget {
  const AvatarSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenWrap(context, [
    for (final size in AvatarSize.values)
      Avatar(name: 'Ada Lovelace', size: size),
    Avatar(name: 'Project', src: specimenPicture),
  ]);
}
