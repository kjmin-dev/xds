import '../../../acme_ui.dart';

class CarouselSpecimen extends StatelessWidget {
  const CarouselSpecimen({super.key});
  @override
  Widget build(BuildContext context) => const Carousel(
    label: 'Reports',
    loop: true,
    items: [
      CarouselItem(
        id: 'design',
        label: 'Design',
        content: Text('Design review'),
      ),
      CarouselItem(
        id: 'release',
        label: 'Release',
        content: Text('Release notes'),
      ),
    ],
  );
}
