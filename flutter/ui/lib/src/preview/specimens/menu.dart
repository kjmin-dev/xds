import '../../../acme_ui.dart';

class MenuSpecimen extends StatelessWidget {
  const MenuSpecimen({super.key, this.initiallyOpen = false});
  final bool initiallyOpen;

  @override
  Widget build(BuildContext context) => Menu(
    label: 'Report',
    defaultOpen: initiallyOpen,
    trigger: (show) => Button(
      label: 'Actions',
      iconEnd: IconName.chevronDown,
      onPressed: show,
    ),
    items: [
      MenuItem(label: 'Rename', icon: IconName.pencil, onSelected: () {}),
      MenuItem(label: 'Duplicate', icon: IconName.copy, onSelected: () {}),
      MenuItem.separator(),
      MenuItem(label: 'Delete', danger: true, onSelected: () {}),
    ],
  );
}
