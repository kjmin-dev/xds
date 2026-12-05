import '../../../acme_ui.dart';

class NavigationRailSpecimen extends StatefulWidget {
  const NavigationRailSpecimen({super.key});

  @override
  State<NavigationRailSpecimen> createState() => _NavigationRailSpecimenState();
}

class _NavigationRailSpecimenState extends State<NavigationRailSpecimen> {
  String selection = 'home';

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 360,
    child: Align(
      alignment: AlignmentDirectional.centerStart,
      child: NavigationRail<String>(
        label: 'Primary navigation',
        header: IconButton(
          icon: IconName.plus,
          label: 'New item',
          variant: ButtonVariant.primary,
          size: ControlSize.sm,
          onPressed: () {},
        ),
        footer: IconButton(
          icon: IconName.settings,
          label: 'Settings',
          variant: ButtonVariant.ghost,
          size: ControlSize.sm,
          onPressed: () {},
        ),
        items: const [
          NavigationRailItem(
            value: 'home',
            label: 'Home',
            icon: IconName.house,
          ),
          NavigationRailItem(
            value: 'search',
            label: 'Search',
            icon: IconName.search,
          ),
          NavigationRailItem(
            value: 'profile',
            label: 'Profile',
            icon: IconName.user,
          ),
        ],
        value: selection,
        onChanged: (next) => setState(() => selection = next),
      ),
    ),
  );
}
