import '../../../acme_ui.dart';
import '../shared.dart';

const _actions = [
  SplitButtonItem(id: 'draft', label: 'Save as draft'),
  SplitButtonItem(id: 'schedule', label: 'Schedule publish'),
  SplitButtonItem(id: 'delete', label: 'Delete', danger: true),
];

class SplitButtonSpecimen extends StatelessWidget {
  const SplitButtonSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenWrap(context, [
    SplitButton(
      label: 'Publish',
      items: _actions,
      variant: SplitButtonVariant.primary,
      size: ControlSize.md,
      onPressed: () {},
      onSelect: (_) {},
    ),
    SplitButton(
      label: 'Export',
      items: _actions,
      variant: SplitButtonVariant.secondary,
      size: ControlSize.sm,
      onPressed: () {},
      onSelect: (_) {},
    ),
    const SplitButton(
      label: 'Locked',
      items: _actions,
      variant: SplitButtonVariant.secondary,
      size: ControlSize.md,
      disabled: true,
    ),
  ]);
}
