import '../../../acme_ui.dart';
import '../shared.dart';

// Icons made of closed shapes, since the current place's icon is filled.
const _places = [
  SidebarSection(
    items: [
      SidebarItem(value: 'home', label: 'Home', icon: IconName.house),
      SidebarItem(
        value: 'messages',
        label: 'Messages',
        icon: IconName.messageSquare,
        count: 12,
      ),
      SidebarItem(
        value: 'activity',
        label: 'Activity',
        icon: IconName.bell,
        count: 3,
      ),
    ],
  ),
  SidebarSection(
    title: 'Library',
    items: [
      SidebarItem(
        value: 'saved',
        label: 'Saved',
        icon: IconName.bookmark,
        count: 128,
      ),
      SidebarItem(value: 'starred', label: 'Starred', icon: IconName.star),
      SidebarItem(value: 'liked', label: 'Liked', icon: IconName.heart),
    ],
  ),
  SidebarSection(
    title: 'Workspace',
    items: [
      SidebarItem(value: 'members', label: 'Members', icon: IconName.users),
      SidebarItem(
        value: 'settings',
        label: 'Settings',
        icon: IconName.settings,
      ),
    ],
  ),
];

class SidebarSpecimen extends StatefulWidget {
  const SidebarSpecimen({super.key});

  @override
  State<SidebarSpecimen> createState() => _SidebarSpecimenState();
}

class _SidebarSpecimenState extends State<SidebarSpecimen> {
  String _place = 'home';

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final collapsed in [false, true]) _framed(context, collapsed),
  ]);

  /// As high as a window would make it, with a page beside it, as an app has.
  Widget _framed(BuildContext context, bool collapsed) {
    final theme = AcmeTheme.of(context);
    final radius = BorderRadius.circular(theme.radius.lg);
    final current = _places
        .expand((section) => section.items)
        .firstWhere((item) => item.value == _place);
    return Container(
      height: 600,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(borderRadius: radius),
      foregroundDecoration: BoxDecoration(
        borderRadius: radius,
        border: Border.all(
          color: theme.colors.borderDefault,
          width: theme.border.widthThin,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Sidebar(
            label: collapsed ? 'Workspace, collapsed' : 'Workspace',
            sections: _places,
            value: _place,
            onChanged: (next) => setState(() => _place = next),
            collapsed: collapsed,
            header: _edge(theme, collapsed, 'Acme', _mark(theme)),
            footer: _edge(
              theme,
              collapsed,
              'Ada Lovelace',
              const Avatar(name: 'Ada Lovelace', size: AvatarSize.sm),
            ),
          ),
          Expanded(
            child: Padding(
              padding: EdgeInsets.all(theme.space.s4),
              child: Text(current.label, variant: TextVariant.heading),
            ),
          ),
        ],
      ),
    );
  }

  /// What a sidebar has at its ends: a picture, and its name where there is room for words.
  Widget _edge(
    AcmeThemeData theme,
    bool collapsed,
    String name,
    Widget picture,
  ) => Padding(
    padding: EdgeInsets.symmetric(
      horizontal: collapsed ? 0 : theme.space.s2,
      vertical: theme.space.s1,
    ),
    child: Row(
      mainAxisAlignment: collapsed
          ? MainAxisAlignment.center
          : MainAxisAlignment.start,
      spacing: theme.space.s2,
      children: [
        picture,
        if (!collapsed) Expanded(child: Text(name, variant: TextVariant.label)),
      ],
    ),
  );

  Widget _mark(AcmeThemeData theme) => Container(
    width: theme.space.s8,
    height: theme.space.s8,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: theme.colors.accentDefault,
      borderRadius: BorderRadius.circular(theme.radius.md),
    ),
    child: Icon(
      IconName.sparkles,
      size: IconSize.sm,
      color: theme.colors.textOnAccent,
    ),
  );
}
