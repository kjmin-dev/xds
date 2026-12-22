import 'package:flutter/widgets.dart' as w;

import 'text.dart';
import 'theme.dart';

/// Adaptive application shell composing top bar, sidebar or navigation rail, tab bar,
/// drawer, and safe-area main content region.
class AppShell extends w.StatelessWidget {
  const AppShell({
    super.key,
    this.title,
    this.topBar,
    this.sidebar,
    this.navigationRail,
    this.tabBar,
    this.drawer,
    this.drawerOpen = false,
    this.onDrawerOpenChanged,
    required this.child,
  });

  final String? title;
  final w.Widget? topBar;
  final w.Widget? sidebar;
  final w.Widget? navigationRail;
  final w.Widget? tabBar;
  final w.Widget? drawer;
  final bool drawerOpen;
  final w.ValueChanged<bool>? onDrawerOpenChanged;
  final w.Widget child;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final colors = theme.colors;

    final body = w.ColoredBox(
      color: colors.backgroundBase,
      child: w.SafeArea(
        child: w.Stack(
          children: [
            w.Column(
              crossAxisAlignment: w.CrossAxisAlignment.stretch,
              children: [
                if (topBar != null)
                  w.DecoratedBox(
                    decoration: w.BoxDecoration(
                      border: w.Border(
                        bottom: w.BorderSide(
                          color: colors.borderDefault,
                          width: theme.border.widthThin,
                        ),
                      ),
                    ),
                    child: topBar,
                  )
                else if (title != null)
                  w.Container(
                    color: colors.backgroundSurface,
                    padding: w.EdgeInsets.symmetric(
                      horizontal: theme.space.s4,
                      vertical: theme.space.s3,
                    ),
                    child: Text(
                      title!,
                      variant: TextVariant.title,
                      tone: TextTone.primary,
                    ),
                  ),
                w.Expanded(
                  child: w.Row(
                    crossAxisAlignment: w.CrossAxisAlignment.stretch,
                    children: [
                      ?navigationRail,
                      if (sidebar != null)
                        w.ConstrainedBox(
                          constraints: const w.BoxConstraints(maxWidth: 280),
                          child: w.ColoredBox(
                            color: colors.backgroundSurface,
                            child: sidebar,
                          ),
                        ),
                      w.Expanded(
                        child: w.Padding(
                          padding: w.EdgeInsets.all(theme.space.s4),
                          child: child,
                        ),
                      ),
                    ],
                  ),
                ),
                ?tabBar,
              ],
            ),
            if (drawerOpen && drawer != null)
              w.Positioned.fill(
                child: w.GestureDetector(
                  onTap: () => onDrawerOpenChanged?.call(false),
                  child: w.ColoredBox(
                    color: colors.scrim,
                    child: w.Align(
                      alignment: w.AlignmentDirectional.centerStart,
                      child: w.ConstrainedBox(
                        constraints: const w.BoxConstraints(
                          minWidth: 240,
                          maxWidth: 320,
                        ),
                        child: w.ColoredBox(
                          color: colors.backgroundSurface,
                          child: w.Padding(
                            padding: w.EdgeInsets.all(theme.space.s4),
                            child: drawer,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );

    return title == null
        ? body
        : w.Semantics(container: true, label: title, child: body);
  }
}
