import '../../../acme_ui.dart';
import '../shared.dart';

class IconSpecimen extends StatelessWidget {
  const IconSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    specimenWrap(context, [
      for (final size in IconSize.values)
        Icon(IconName.star, size: size, label: size.name),
    ]),
    specimenWrap(context, [
      for (final filled in [false, true]) Icon(IconName.heart, filled: filled),
    ]),
  ]);
}
