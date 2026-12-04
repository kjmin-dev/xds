import '../../../acme_ui.dart';
import '../shared.dart';

class SkeletonSpecimen extends StatelessWidget {
  const SkeletonSpecimen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return specimenColumn(context, [
      for (final shape in SkeletonShape.values)
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: Skeleton(
            shape: shape,
            width: shape == SkeletonShape.circle
                ? theme.sizes.avatarMd
                : theme.sizes.avatarXl * 2,
            height: shape == SkeletonShape.text
                ? theme.space.s3
                : theme.sizes.avatarMd,
          ),
        ),
    ]);
  }
}
