import '../../../acme_ui.dart';
import '../shared.dart';

class ToggleGroupSpecimen extends StatefulWidget {
  const ToggleGroupSpecimen({super.key});

  @override
  State<ToggleGroupSpecimen> createState() => _ToggleGroupSpecimenState();
}

class _ToggleGroupSpecimenState extends State<ToggleGroupSpecimen> {
  List<String> view = ['list'];
  List<String> filters = ['starred', 'saved'];
  List<String> compact = ['grid'];

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    ToggleGroup<String>(
      label: 'View',
      options: const [
        ToggleGroupOption(value: 'list', label: 'List', icon: IconName.list),
        ToggleGroupOption(
          value: 'grid',
          label: 'Grid',
          icon: IconName.layoutGrid,
        ),
        ToggleGroupOption(
          value: 'calendar',
          label: 'Calendar',
          icon: IconName.calendar,
        ),
      ],
      values: view,
      onChanged: (next) => setState(() => view = next),
    ),
    ToggleGroup<String>(
      label: 'Filters',
      multiple: true,
      options: const [
        ToggleGroupOption(
          value: 'starred',
          label: 'Starred',
          icon: IconName.star,
        ),
        ToggleGroupOption(
          value: 'saved',
          label: 'Saved',
          icon: IconName.bookmark,
        ),
        ToggleGroupOption(value: 'pinned', label: 'Pinned', icon: IconName.pin),
        ToggleGroupOption(
          value: 'locked',
          label: 'Locked',
          icon: IconName.lock,
          disabled: true,
        ),
      ],
      values: filters,
      onChanged: (next) => setState(() => filters = next),
    ),
    ToggleGroup<String>(
      label: 'Layout',
      size: ControlSize.sm,
      options: const [
        ToggleGroupOption(
          value: 'list',
          label: 'List',
          icon: IconName.list,
          iconOnly: true,
        ),
        ToggleGroupOption(
          value: 'grid',
          label: 'Grid',
          icon: IconName.layoutGrid,
          iconOnly: true,
        ),
        ToggleGroupOption(
          value: 'calendar',
          label: 'Calendar',
          icon: IconName.calendar,
          iconOnly: true,
        ),
      ],
      values: compact,
      onChanged: (next) => setState(() => compact = next),
    ),
  ]);
}
