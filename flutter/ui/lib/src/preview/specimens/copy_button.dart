import '../../../acme_ui.dart';
import '../shared.dart';

class CopyButtonSpecimen extends StatelessWidget {
  const CopyButtonSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Wrap(
      spacing: AcmeTheme.of(context).space.s2,
      runSpacing: AcmeTheme.of(context).space.s2,
      children: const [
        CopyButton(value: 'xds doctor', label: 'Copy command'),
        CopyButton(
          value: 'xds doctor',
          variant: CopyButtonVariant.ghost,
          size: CopyButtonSize.sm,
        ),
      ],
    ),
  ]);
}
