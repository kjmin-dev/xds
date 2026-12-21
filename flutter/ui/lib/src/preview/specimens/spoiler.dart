import '../../../acme_ui.dart';
import '../shared.dart';

class SpoilerSpecimen extends StatefulWidget {
  const SpoilerSpecimen({super.key});

  @override
  State<SpoilerSpecimen> createState() => _SpoilerSpecimenState();
}

class _SpoilerSpecimenState extends State<SpoilerSpecimen> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Spoiler(
      label: 'Release notes',
      maxLines: 2,
      expanded: _expanded,
      onExpandedChanged: (expanded) => setState(() => _expanded = expanded),
      child: const Text(
        'Tier 4 introduces adaptive layout primitives, media viewers, reorderable lists, and touch-first controls including Fab, PullToRefresh, SwipeableRow, and WheelPicker.',
        variant: TextVariant.body,
        tone: TextTone.primary,
      ),
    ),
  ]);
}
