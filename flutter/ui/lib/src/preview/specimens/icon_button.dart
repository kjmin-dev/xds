import '../../../acme_ui.dart';
import '../shared.dart';

class IconButtonSpecimen extends StatefulWidget {
  const IconButtonSpecimen({super.key, this.extraVariants = const []});
  final List<CustomButtonVariant> extraVariants;

  @override
  State<IconButtonSpecimen> createState() => _IconButtonSpecimenState();
}

class _IconButtonSpecimenState extends State<IconButtonSpecimen> {
  bool enabled = true;

  void toggleSample() => setState(() => enabled = !enabled);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final variant in ButtonVariant.values)
      specimenWrap(context, [
        for (final size in ControlSize.values)
          IconButton(
            label: '${variant.name} ${size.name}',
            icon: IconName.star,
            size: size,
            variant: variant,
            onPressed: toggleSample,
          ),
      ]),
    for (final variant in widget.extraVariants)
      specimenWrap(context, [
        for (final size in ControlSize.values)
          IconButton(
            label: '${variant.name} ${size.name}',
            icon: IconName.star,
            size: size,
            variant: variant,
            onPressed: toggleSample,
          ),
      ]),
    specimenWrap(context, [
      IconButton(
        label: 'Saved',
        icon: IconName.bookmark,
        selected: enabled,
        onPressed: toggleSample,
      ),
      IconButton(
        label: 'Saving',
        icon: IconName.bookmark,
        loading: true,
        onPressed: toggleSample,
      ),
      IconButton(
        label: 'Disabled',
        icon: IconName.bookmark,
        disabled: true,
        onPressed: toggleSample,
      ),
    ]),
  ]);
}
