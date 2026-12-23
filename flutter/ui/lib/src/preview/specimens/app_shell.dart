import '../../../acme_ui.dart';
import '../shared.dart';

class AppShellSpecimen extends OverlaySpecimen {
  const AppShellSpecimen({super.key, super.initiallyOpen});

  @override
  State<AppShellSpecimen> createState() => _AppShellSpecimenState();
}

class _AppShellSpecimenState extends OverlaySpecimenState<AppShellSpecimen> {
  String _tab = 'home';

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return specimenColumn(context, [
      for (final (title, sizeClass) in const [
        ('Compact workspace', AppShellSizeClass.compact),
        ('Medium workspace', AppShellSizeClass.medium),
      ])
        SizedBox(
          height: theme.space.s16 * 5,
          child: AppShell(
            title: title,
            sizeClass: sizeClass,
            tabBar: TabBar(
              label: 'Main',
              value: _tab,
              onChanged: (tab) => setState(() => _tab = tab),
              items: previewTabs,
            ),
            navigationRail: NavigationRail(
              label: 'Main',
              value: _tab,
              onChanged: (tab) => setState(() => _tab = tab),
              items: [
                for (final tab in previewTabs)
                  NavigationRailItem(
                    value: tab.value,
                    label: tab.label,
                    icon: tab.icon,
                  ),
              ],
            ),
            drawer: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: theme.space.s2,
              children: [
                const Text('Projects', variant: TextVariant.heading),
                for (final name in ['Tokens', 'Components', 'Docs'])
                  Button(
                    label: name,
                    variant: ButtonVariant.ghost,
                    onPressed: close,
                  ),
              ],
            ),
            drawerOpen: open && sizeClass == AppShellSizeClass.compact,
            onDrawerOpenChanged: (next) => setState(() => open = next),
            child: Text(
              'The navigation goes by the width of the shell.',
              variant: TextVariant.body,
              tone: TextTone.secondary,
            ),
          ),
        ),
    ]);
  }
}
