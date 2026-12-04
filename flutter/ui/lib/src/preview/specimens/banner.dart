import '../../../acme_ui.dart';
import '../shared.dart';

class BannerSpecimen extends StatefulWidget {
  const BannerSpecimen({super.key});

  @override
  State<BannerSpecimen> createState() => _BannerSpecimenState();
}

class _BannerSpecimenState extends State<BannerSpecimen> {
  bool dismissed = false;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final tone in BannerTone.values)
      if (tone != BannerTone.info || !dismissed)
        Banner(
          message: 'Project settings updated.',
          title: tone.name,
          tone: tone,
          onDismiss: tone == BannerTone.info
              ? () => setState(() => dismissed = true)
              : null,
        ),
  ]);
}
