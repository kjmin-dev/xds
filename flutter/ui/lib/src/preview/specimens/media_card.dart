import '../../../acme_ui.dart';
import '../shared.dart';

class MediaCardSpecimen extends StatelessWidget {
  const MediaCardSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final layout in MediaLayout.values)
      MediaCard(
        layout: layout,
        title: 'Building a design system',
        meta: const ['Design', '4 min'],
        src: specimenPicture,
        alt: 'Blue gradient',
        onPressed: () {},
        action: IconButton(
          label: 'Save',
          icon: IconName.bookmark,
          onPressed: () {},
        ),
      ),
  ]);
}
