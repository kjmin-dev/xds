import '../../../acme_ui.dart';

class MenuSpecimen extends StatelessWidget {
  const MenuSpecimen({super.key, this.initiallyOpen = false});
  final bool initiallyOpen;

  @override
  Widget build(BuildContext context) => Wrap(
    children: [
      Menu(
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
          MenuItem(
            label: 'Archive',
            icon: IconName.folder,
            disabled: true,
            onSelected: () {},
          ),
          MenuItem.submenu(
            label: 'Share',
            icon: IconName.share2,
            items: [
              MenuItem(label: 'Copy the link', onSelected: () {}),
              const MenuItem.separator(),
              MenuItem.submenu(
                label: 'Send to',
                items: [
                  MenuItem(label: 'The team', onSelected: () {}),
                  MenuItem(label: 'Everyone', onSelected: () {}),
                ],
              ),
            ],
          ),
          const MenuItem.separator(),
          MenuItem(label: 'Delete', danger: true, onSelected: () {}),
        ],
      ),
      Menu(
        label: 'File actions',
        triggerMode: MenuTriggerMode.context,
        trigger: (show) => Button(label: 'File actions', onPressed: show),
        items: [MenuItem(label: 'Rename', shortcut: 'F2', onSelected: () {})],
      ),
    ],
  );
}
