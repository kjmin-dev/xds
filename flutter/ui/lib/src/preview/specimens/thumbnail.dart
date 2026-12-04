import '../../../acme_ui.dart';
import '../shared.dart';

class ThumbnailSpecimen extends StatelessWidget {
  const ThumbnailSpecimen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return specimenWrap(context, [
      for (final ratio in ThumbnailRatio.values)
        SizedBox(
          width: theme.sizes.avatarXl * 2,
          child: Thumbnail(
            ratio: ratio,
            src: specimenPicture,
            alt: 'Blue and violet gradient',
            badge: '3:24',
            progress: .4,
          ),
        ),
      SizedBox(
        width: theme.sizes.avatarXl * 2,
        child: Thumbnail(alt: 'No picture'),
      ),
    ]);
  }
}
