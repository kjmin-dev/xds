import 'dart:ui' show SemanticsRole;

import 'package:flutter/widgets.dart' hide Icon;

import 'glass.dart';
import 'icon.dart';
import 'labels.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

class TopBar extends StatelessWidget {
  const TopBar({
    super.key,
    required this.title,
    this.onBack,
    this.backLabel,
    this.trailing,
    this.surface = Surface.solid,
  });
  final String title;

  /// Names the back button for a screen reader: the `back` of the closest [Labels] unless set.
  final String? backLabel;
  final VoidCallback? onBack;
  final Widget? trailing;
  final Surface surface;
  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors, s = theme.sizes;
    final bar = SizedBox(
      height: s.bar,
      child: Padding(
        padding: EdgeInsets.symmetric(horizontal: theme.space.s4),
        child: Row(
          spacing: theme.space.s3,
          children: [
            if (onBack != null)
              Semantics(
                button: true,
                label: backLabel ?? Labels.of(context).back,
                child: Pressable(
                  onPressed: onBack,
                  alignment: AlignmentDirectional.center,
                  radius: BorderRadius.circular(theme.radius.full),
                  builder: (pressed, hovered) => Container(
                    width: s.controlSm,
                    height: s.controlSm,
                    decoration: BoxDecoration(
                      color: pressed
                          ? c.controlPressed
                          : hovered
                          ? c.controlHover
                          : c.topBarActionBackground,
                      shape: BoxShape.circle,
                    ),
                    child: Center(
                      child: Icon(
                        IconName.chevronLeft,
                        size: IconSize.md,
                        color: c.topBarAction,
                        directional: true,
                      ),
                    ),
                  ),
                ),
              ),
            Expanded(
              child: Semantics(
                header: true,
                child: Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.text(
                    theme.typography.heading,
                    surface == Surface.glass ? c.glassForeground : c.topBarText,
                  ),
                ),
              ),
            ),
            ?trailing,
          ],
        ),
      ),
    );
    return surface == Surface.glass
        ? GlassPanel(radius: BorderRadius.zero, child: bar)
        : ColoredBox(color: c.topBarBackground, child: bar);
  }
}

class TabBarItem<T> {
  const TabBarItem({
    required this.value,
    required this.label,
    required this.icon,
  });
  final T value;
  final String label;
  final IconName icon;
}

class TabBar<T> extends StatelessWidget {
  const TabBar({
    super.key,
    required this.items,
    required this.value,
    required this.onChanged,
    this.surface = Surface.solid,
    this.label,
  });
  final List<TabBarItem<T>> items;
  final T value;
  final ValueChanged<T> onChanged;
  final Surface surface;
  final String? label;
  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final radius = BorderRadius.circular(theme.radius.full);
    final bar = SizedBox(
      height: theme.sizes.bar + theme.space.s1 * 2,
      child: Padding(
        padding: EdgeInsets.all(theme.space.s1),
        child: Row(
          children: [
            for (final item in items)
              Expanded(
                child: Builder(
                  builder: (context) {
                    final selected = item.value == value;
                    final color = selected
                        ? c.tabBarTextSelected
                        : surface == Surface.glass
                        ? c.glassForeground
                        : c.tabBarText;
                    return Semantics(
                      container: true,
                      excludeSemantics: true,
                      role: SemanticsRole.tab,
                      onTap: () => onChanged(item.value),
                      selected: selected,
                      label: item.label,
                      child: Pressable(
                        onPressed: () => onChanged(item.value),
                        alignment: AlignmentDirectional.center,
                        radius: radius,
                        builder: (pressed, hovered) => DecoratedBox(
                          decoration: BoxDecoration(
                            color: selected
                                ? (pressed
                                      ? c.accentSubtlePressed
                                      : hovered
                                      ? c.accentSubtleHover
                                      : c.tabBarSelectedBackground)
                                : pressed
                                ? c.controlPressed
                                : hovered
                                ? c.controlHover
                                : null,
                            borderRadius: radius,
                          ),
                          child: Center(
                            child: ExcludeSemantics(
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    item.icon,
                                    color: color,
                                    size: IconSize.lg,
                                    filled: selected,
                                  ),
                                  SizedBox(height: theme.space.s0_5),
                                  Text(
                                    item.label,
                                    style: theme.text(
                                      theme.typography.footnote,
                                      color,
                                    ),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
          ],
        ),
      ),
    );
    return Semantics(
      container: true,
      label: label,
      role: items.isEmpty ? null : SemanticsRole.tabBar,
      explicitChildNodes: true,
      child: surface == Surface.glass
          ? GlassPanel(radius: radius, child: bar)
          : DecoratedBox(
              decoration: BoxDecoration(
                color: c.tabBarBackground,
                borderRadius: radius,
                border: Border.all(
                  color: c.tabBarBorder,
                  width: theme.border.widthThin,
                ),
                boxShadow: [theme.shadow.raised.toBoxShadow()],
              ),
              child: bar,
            ),
    );
  }
}
