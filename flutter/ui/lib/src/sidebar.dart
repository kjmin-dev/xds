import 'dart:math' as math;
import 'dart:ui' show FontFeature, SemanticsRole;

import 'package:flutter/widgets.dart' hide Icon;

import 'icon.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';
import 'tokens/types.dart';

/// One place of a [Sidebar].
class SidebarItem<T> {
  const SidebarItem({
    required this.value,
    required this.label,
    required this.icon,
    this.count = 0,
  });

  final T value;
  final String label;

  /// One made of closed shapes: it is drawn filled for the current place.
  final IconName icon;

  /// How many things the place holds, at the end of its row. Zero or less shows none.
  final int count;
}

/// A group of places of a [Sidebar].
class SidebarSection<T> {
  const SidebarSection({required this.items, this.title});

  /// Shown above the places; a hairline takes its place while the sidebar is collapsed.
  final String? title;
  final List<SidebarItem<T>> items;
}

/// The part of an AppShell its child is drawn in, for a [Sidebar] to fit it.
class ShellSlot extends InheritedWidget {
  const ShellSlot({
    super.key,
    this.drawer = false,
    this.narrow = false,
    this.onCollapsed,
    required super.child,
  });

  final bool drawer;

  /// Whether the slot is as wide as a rail, and not as an open sidebar.
  final bool narrow;

  /// Called while the tree is built, with a sidebar in the slot and whether it is collapsed.
  final void Function(Object sidebar, bool collapsed)? onCollapsed;

  static ShellSlot? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<ShellSlot>();

  @override
  bool updateShouldNotify(ShellSlot oldWidget) =>
      oldWidget.drawer != drawer || oldWidget.narrow != narrow;
}

/// The top-level places of an app beside its content, where a tablet, an unfolded screen or a
/// window has the room. The current one is tinted, its title heavier and its icon filled, so the
/// place does not depend on the tint alone. The places scroll when there are more than fit; the
/// [header] and the [footer] stay.
///
/// Give it to the `sidebar` of an AppShell, which draws it beside the content of an expanded
/// shell and in the drawer of a compact one, or give it a height of its own.
class Sidebar<T> extends StatefulWidget {
  const Sidebar({
    super.key,
    required this.sections,
    required this.value,
    required this.onChanged,
    required this.label,
    this.collapsed = false,
    this.header,
    this.footer,
  });

  final List<SidebarSection<T>> sections;

  /// The current place.
  final T value;
  final ValueChanged<T> onChanged;

  /// Names the navigation for assistive technology.
  final String label;

  /// Icons alone, as narrow as a rail. The app decides when, and holds the state.
  final bool collapsed;

  /// At the top, such as the app's name. It has to fit the rail itself while [collapsed].
  final Widget? header;

  /// At the bottom, such as an account row. It has to fit the rail itself while [collapsed].
  final Widget? footer;

  @override
  State<Sidebar<T>> createState() => _SidebarState<T>();
}

class _SidebarState<T> extends State<Sidebar<T>> {
  ShellSlot? _slot;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _slot = ShellSlot.maybeOf(context);
    _slot?.onCollapsed?.call(this, widget.collapsed);
  }

  @override
  void didUpdateWidget(Sidebar<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.collapsed != widget.collapsed) {
      _slot?.onCollapsed?.call(this, widget.collapsed);
    }
  }

  @override
  void dispose() {
    _slot?.onCollapsed?.call(this, false);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final Sidebar(:sections, :header, :footer) = widget;
    final slot = _slot, inDrawer = slot?.drawer ?? false;
    // The slot of a shell is as wide as it was until the frame after the app asks for another, and
    // an open sidebar does not fit a narrow one.
    final collapsed = widget.collapsed || (slot?.narrow ?? false);
    // The drawer has a padding of its own. A focus ring lies outside its row, where the scroll
    // clips it, so it needs its width there too.
    final inset = inDrawer ? theme.focus.width : theme.space.s2;
    Widget edge(Widget child) => Padding(
      padding: EdgeInsets.symmetric(horizontal: inset),
      child: child,
    );
    final places = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final (index, section) in sections.indexed) ...[
          ?_heading(theme, section.title, collapsed, first: index == 0),
          for (final item in section.items)
            _SidebarPlace(
              key: ValueKey(item.value),
              item: item,
              selected: item.value == widget.value,
              collapsed: collapsed,
              onPressed: () => widget.onChanged(item.value),
            ),
        ],
      ],
    );
    final scrollInset = EdgeInsets.symmetric(
      horizontal: inset,
      vertical: theme.focus.width,
    );
    Widget body = Padding(
      padding: EdgeInsets.symmetric(vertical: inDrawer ? 0 : theme.space.s2),
      child: LayoutBuilder(
        builder: (context, constraints) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: constraints.hasBoundedHeight
              ? MainAxisSize.max
              : MainAxisSize.min,
          spacing: theme.space.s2,
          children: [
            if (header != null) edge(header),
            if (constraints.hasBoundedHeight)
              Expanded(
                child: SingleChildScrollView(
                  // The page beside it is what a tap on the status bar scrolls.
                  primary: false,
                  padding: scrollInset,
                  child: places,
                ),
              )
            else
              Padding(padding: scrollInset, child: places),
            if (footer != null) edge(footer),
          ],
        ),
      ),
    );
    if (slot == null || collapsed) {
      body = SizedBox(
        width: collapsed ? theme.sizes.sidebarRail : theme.sizes.sidebar,
        child: body,
      );
    }
    // The slot, and the drawer, may be wider than the rail.
    if (slot != null && collapsed) {
      body = Align(alignment: AlignmentDirectional.topStart, child: body);
    }
    return Semantics(
      container: true,
      explicitChildNodes: true,
      role: SemanticsRole.navigation,
      label: widget.label,
      // The drawer has a surface, and both slots of a shell have an edge.
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: inDrawer ? null : c.sidebarBackground,
          border: slot != null
              ? null
              : BorderDirectional(
                  end: BorderSide(
                    color: c.sidebarBorder,
                    width: theme.border.widthThin,
                  ),
                ),
        ),
        child: body,
      ),
    );
  }

  /// What stands above a section: its title, or in the rail a line between two of them.
  Widget? _heading(
    AcmeThemeData theme,
    String? title,
    bool collapsed, {
    required bool first,
  }) {
    final space = theme.space;
    if (collapsed) {
      if (first) return null;
      return Padding(
        padding: EdgeInsets.all(space.s2),
        child: SizedBox(
          height: theme.border.widthThin,
          child: ColoredBox(color: theme.colors.sidebarBorder),
        ),
      );
    }
    final above = first ? 0.0 : space.s4;
    if (title == null) return first ? null : SizedBox(height: above);
    return Padding(
      padding: EdgeInsetsDirectional.fromSTEB(
        space.s2,
        above,
        space.s2,
        space.s1,
      ),
      child: Semantics(
        header: true,
        child: Text(
          title,
          style: theme.text(
            theme.typography.footnote,
            theme.colors.sidebarSectionTitle,
          ),
        ),
      ),
    );
  }
}

class _SidebarPlace<T> extends StatelessWidget {
  const _SidebarPlace({
    super.key,
    required this.item,
    required this.selected,
    required this.collapsed,
    required this.onPressed,
  });

  final SidebarItem<T> item;
  final bool selected, collapsed;
  final VoidCallback onPressed;

  // How many things a place holds, not how many are waiting, so it is a number and no red badge.
  static const _maxCount = 99;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final radius = BorderRadius.circular(theme.radius.md);
    // The rail has no room for the count, and says no more than it shows.
    final count = collapsed || item.count <= 0
        ? null
        : item.count > _maxCount
        ? '$_maxCount+'
        : '${item.count}';
    // Under a pointer it is a compact list row, as on the other clients that have one.
    final label = switch (theme.input) {
      Input.pointer =>
        selected ? theme.typography.label : theme.typography.detail,
      Input.touch =>
        selected ? theme.typography.bodyStrong : theme.typography.body,
    };
    final icon = Icon(
      item.icon,
      size: IconSize.md,
      color: selected ? c.textPrimary : c.textSecondary,
      filled: selected,
    );
    return Semantics(
      container: true,
      excludeSemantics: true,
      button: true,
      selected: selected,
      label: count == null ? item.label : '${item.label}, $count',
      onTap: onPressed,
      child: Pressable(
        onPressed: onPressed,
        radius: radius,
        builder: (pressed, hovered) => Container(
          constraints: BoxConstraints(
            minHeight: math.max(
              theme.sizes.listRowCompact,
              theme.sizes.targetMin,
            ),
          ),
          alignment: collapsed ? Alignment.center : null,
          padding: collapsed
              ? null
              : EdgeInsets.symmetric(
                  horizontal: theme.space.s4,
                  vertical: theme.space.s1,
                ),
          decoration: BoxDecoration(
            color: selected
                ? (pressed || hovered
                      ? c.listRowBackgroundSelectedHover
                      : c.listRowBackgroundSelected)
                : pressed
                ? c.listRowBackgroundPressed
                : hovered
                ? c.listRowBackgroundHover
                : null,
            borderRadius: radius,
          ),
          child: collapsed
              ? icon
              : Row(
                  spacing: theme.space.s3,
                  children: [
                    icon,
                    Expanded(
                      child: Text(
                        item.label,
                        style: theme.text(label, c.textPrimary),
                      ),
                    ),
                    if (count != null)
                      Text(
                        count,
                        style: theme
                            .text(theme.typography.detail, c.textSecondary)
                            .copyWith(
                              fontFeatures: const [
                                FontFeature.tabularFigures(),
                              ],
                            ),
                      ),
                  ],
                ),
        ),
      ),
    );
  }
}
