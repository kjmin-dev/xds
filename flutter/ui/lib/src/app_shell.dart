import 'dart:ui' show SemanticsRole;

import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'labels.dart';
import 'modals.dart';
import 'text.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// How an [AppShell] lays itself out: by its own width with [auto], or as one of the others
/// whatever its width is.
enum AppShellSizeClass {
  auto,
  compact,
  medium,
  expanded;

  /// The size class of a shell [width] wide.
  static AppShellSizeClass of(double width) => width < 600
      ? compact
      : width < 840
      ? medium
      : expanded;
}

/// Adaptive application shell. By its own width it shows the top bar with the [tabBar] (compact,
/// under 600), the [navigationRail] (medium, under 840) or the [sidebar] (expanded) beside the
/// main content, inside the screen's safe area. A medium shell without a rail shows the sidebar,
/// and an expanded one without a sidebar the rail.
///
/// The [drawer] opens over it while [drawerOpen]: it takes the focus, and closes on a press
/// outside, Escape or Back. A compact shell without a tab bar and a drawer of its own has its
/// sidebar there. The app opens and closes it in [onDrawerOpenChanged].
///
/// The content keeps its state as the size class changes.
class AppShell extends w.StatefulWidget {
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
    this.sizeClass = AppShellSizeClass.auto,
    this.onSizeClassChanged,
    required this.child,
  });

  /// The header without a [topBar], and the shell's name.
  final String? title;
  final w.Widget? topBar;
  final w.Widget? sidebar;
  final w.Widget? navigationRail;
  final w.Widget? tabBar;
  final w.Widget? drawer;
  final bool drawerOpen;
  final w.ValueChanged<bool>? onDrawerOpenChanged;
  final AppShellSizeClass sizeClass;

  /// Called with the size class the shell has, as it is first laid out and each time it changes.
  final w.ValueChanged<AppShellSizeClass>? onSizeClassChanged;
  final w.Widget child;

  @override
  w.State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends w.State<AppShell> {
  AppShellSizeClass? _reported;

  // The size class is known during the layout, where the app cannot be called.
  void _report(AppShellSizeClass sizeClass) {
    if (_reported == sizeClass) return;
    _reported = sizeClass;
    w.WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _reported == sizeClass) {
        widget.onSizeClassChanged?.call(sizeClass);
      }
    });
  }

  w.Widget _navigation(w.Widget child, {w.Key? key}) => w.Semantics(
    key: key,
    container: true,
    explicitChildNodes: true,
    role: SemanticsRole.navigation,
    label: Labels.of(context).navigation,
    child: child,
  );

  w.Widget _sidebar(AcmeThemeData theme) => w.SizedBox(
    width: theme.sizes.sidebar,
    child: w.DecoratedBox(
      decoration: w.BoxDecoration(
        color: theme.colors.backgroundSurface,
        border: w.BorderDirectional(
          end: w.BorderSide(
            color: theme.colors.borderDefault,
            width: theme.border.widthThin,
          ),
        ),
      ),
      child: widget.sidebar,
    ),
  );

  w.Widget _drawer(AcmeThemeData theme, w.Widget content) => w.Align(
    alignment: w.AlignmentDirectional.centerStart,
    child: w.ConstrainedBox(
      // A strip of the page stays in sight, to press on.
      constraints: w.BoxConstraints(
        maxWidth: w.MediaQuery.widthOf(context) - theme.space.s12,
      ),
      child: w.SizedBox(
        width: theme.sizes.sidebar,
        height: double.infinity,
        child: w.DecoratedBox(
          decoration: w.BoxDecoration(
            color: theme.colors.backgroundSurface,
            boxShadow: [theme.shadow.overlay.toBoxShadow()],
          ),
          child: w.SafeArea(
            child: w.Semantics(
              scopesRoute: true,
              explicitChildNodes: true,
              child: _navigation(
                w.Padding(
                  padding: w.EdgeInsets.all(theme.space.s4),
                  child: content,
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );

  w.Widget _header(AcmeThemeData theme, {required bool hasDrawer}) {
    final open = widget.onDrawerOpenChanged;
    return w.Container(
      constraints: w.BoxConstraints(minHeight: theme.sizes.bar),
      padding: w.EdgeInsets.symmetric(horizontal: theme.space.s4),
      decoration: w.BoxDecoration(
        color: theme.colors.backgroundSurface,
        border: w.Border(
          bottom: w.BorderSide(
            color: theme.colors.borderDefault,
            width: theme.border.widthThin,
          ),
        ),
      ),
      child: w.Row(
        spacing: theme.space.s2,
        children: [
          // The app's own top bar has what opens its drawer; this header is the shell's.
          if (hasDrawer && open != null)
            IconButton(
              icon: IconName.menu,
              label: Labels.of(context).navigation,
              onPressed: () => open(true),
              variant: ButtonVariant.ghost,
              size: ControlSize.sm,
            ),
          w.Expanded(
            child: Text(
              widget.title!,
              variant: TextVariant.heading,
              tone: TextTone.primary,
              heading: true,
            ),
          ),
        ],
      ),
    );
  }

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    return w.LayoutBuilder(
      builder: (context, constraints) {
        final size = widget.sizeClass == AppShellSizeClass.auto
            ? AppShellSizeClass.of(constraints.maxWidth)
            : widget.sizeClass;
        _report(size);
        return _shell(theme, size);
      },
    );
  }

  w.Widget _shell(AcmeThemeData theme, AppShellSizeClass size) {
    final AppShell(:sidebar, :navigationRail, :tabBar, :title, :topBar) =
        widget;
    final compact = size == AppShellSizeClass.compact;
    final showsSidebar =
        !compact &&
        sidebar != null &&
        (size == AppShellSizeClass.expanded || navigationRail == null);
    final showsRail = !compact && !showsSidebar && navigationRail != null;
    // An app that has only a tab bar is not left without its navigation.
    final showsTabBar =
        tabBar != null && (compact || (!showsSidebar && !showsRail));
    final drawer =
        widget.drawer ?? (compact && tabBar == null ? sidebar : null);

    final body = w.ColoredBox(
      color: theme.colors.backgroundBase,
      child: w.SafeArea(
        child: w.Column(
          crossAxisAlignment: w.CrossAxisAlignment.stretch,
          children: [
            if (topBar != null)
              w.KeyedSubtree(key: const w.ValueKey('header'), child: topBar)
            else if (title != null)
              _header(theme, hasDrawer: drawer != null),
            w.Expanded(
              // The keys keep the state of the content and of a navigation that stays, whatever
              // comes and goes beside them.
              key: const w.ValueKey('body'),
              child: w.Row(
                crossAxisAlignment: w.CrossAxisAlignment.stretch,
                children: [
                  if (showsRail)
                    _navigation(navigationRail, key: const w.ValueKey('rail')),
                  if (showsSidebar)
                    _navigation(
                      _sidebar(theme),
                      key: const w.ValueKey('sidebar'),
                    ),
                  w.Expanded(
                    key: const w.ValueKey('main'),
                    child: w.Semantics(
                      container: true,
                      explicitChildNodes: true,
                      role: SemanticsRole.main,
                      label: title,
                      child: w.Padding(
                        padding: w.EdgeInsets.all(theme.space.s4),
                        child: widget.child,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            if (showsTabBar) _navigation(tabBar, key: const w.ValueKey('tabs')),
            ModalPanel(
              key: const w.ValueKey('drawer'),
              open: widget.drawerOpen && drawer != null,
              onClose: () => widget.onDrawerOpenChanged?.call(false),
              entry: PanelEntry.side,
              closeLabel: Labels.of(context).close,
              child: drawer == null
                  ? const w.SizedBox.shrink()
                  : _drawer(theme, drawer),
            ),
          ],
        ),
      ),
    );
    return body;
  }
}
