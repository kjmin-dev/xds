import '../../../acme_ui.dart';
import '../shared.dart';

class AspectRatioSpecimen extends StatelessWidget {
  const AspectRatioSpecimen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return specimenColumn(context, [
      AspectRatio(
        ratio: AspectRatioValue.ratio16x9,
        child: ColoredBox(
          color: theme.colors.backgroundSurface,
          child: const Center(
            child: Text(
              '16:9 AspectRatio',
              variant: TextVariant.label,
              tone: TextTone.secondary,
            ),
          ),
        ),
      ),
    ]);
  }
}
