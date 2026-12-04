import '../../../acme_ui.dart';
import '../shared.dart';

class TextSpecimen extends StatelessWidget {
  const TextSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final role in TextVariant.values) Text(role.name, variant: role),
    specimenWrap(context, [
      for (final tone in TextTone.values) Text(tone.name, tone: tone),
    ]),
  ]);
}
