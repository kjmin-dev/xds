import 'dart:math' as math;
import 'dart:ui' show SemanticsRole;

import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'labels.dart';
import 'modals.dart';
import 'shell_slot.dart';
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
/// The content keeps its state as the size class changes. It ends above an on-screen keyboard, as
/// in a Material Scaffold: the tab bar stays where it is, under the keyboard.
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

  /// The collapsed Sidebar beside the content, and whether the slot is as narrow as it.
  Object? _rail;
  bool _narrow = false;

  // A Sidebar says so as it is built, inside the layout of the shell around it. One that takes the
  // place of another says so before the other leaves.
  void _fit(Object sidebar, bool collapsed) {
    if (collapsed) {
      _rail = sidebar;
    } else if (_rail == sidebar) {
      _rail = null;
    }
    w.WidgetsBinding.instance.addPostFrameCallback((_) {
      final narrow = _rail != null;
      if (mounted && _narrow != narrow) setState(() => _narrow = narrow);
    });
  }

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

  w.Widget _sidebar(AcmeThemeData theme, w.Widget sidebar) => w.SizedBox(
    width: _narrow ? theme.sizes.sidebarRail : theme.sizes.sidebar,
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
      child: ShellSlot(narrow: _narrow, onCollapsed: _fit, child: sidebar),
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
              child: _AboveKeyboard(
                child: _navigation(
                  w.Padding(
                    padding: w.EdgeInsets.all(theme.space.s4),
                    child: ShellSlot(drawer: true, child: content),
                  ),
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
        // A keyboard takes the edge of the screen it covers out of `padding`, and the tab bar would
        // sink into it as the keyboard comes up: `viewPadding` still has it.
        final edge = w.MediaQuery.viewPaddingOf(context).bottom;
        final end = math.max(edge, w.MediaQuery.paddingOf(context).bottom);
        // What a keyboard covers of the shell, which ends above that edge already.
        final covered = w.MediaQuery.viewInsetsOf(context).bottom - end;
        return _shell(theme, size, edge, math.max(0, covered));
      },
    );
  }

  w.Widget _shell(
    AcmeThemeData theme,
    AppShellSizeClass size,
    double edge,
    double covered,
  ) {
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
        minimum: w.EdgeInsets.only(bottom: edge),
        child: w.Column(
          crossAxisAlignment: w.CrossAxisAlignment.stretch,
          children: [
            if (topBar != null)
              w.KeyedSubtree(key: const w.ValueKey('header'), child: topBar)
            else if (title != null)
              _header(theme, hasDrawer: drawer != null),
            w.Expanded(
              child: w.CustomMultiChildLayout(
                delegate: _BodyAndTabs(covered: showsTabBar ? covered : 0),
                children: [
                  w.LayoutId(
                    // The keys keep the state of the content and of a navigation that stays,
                    // whatever comes and goes beside them.
                    key: const w.ValueKey('body'),
                    id: _Slot.body,
                    child: w.Row(
                      crossAxisAlignment: w.CrossAxisAlignment.stretch,
                      children: [
                        if (showsRail)
                          _navigation(
                            navigationRail,
                            key: const w.ValueKey('rail'),
                          ),
                        if (showsSidebar)
                          _navigation(
                            _sidebar(theme, sidebar),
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
                              // A rail and a sidebar keep their height: what they hold may not
                              // fit beside a keyboard, and the person is typing elsewhere.
                              padding: w.EdgeInsets.all(theme.space.s4).add(
                                w.EdgeInsets.only(
                                  bottom: showsTabBar ? 0 : covered,
                                ),
                              ),
                              child: w.MediaQuery.removeViewInsets(
                                context: context,
                                removeBottom: true,
                                child: widget.child,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (showsTabBar)
                    w.LayoutId(
                      key: const w.ValueKey('tabs'),
                      id: _Slot.tabs,
                      child: _navigation(tabBar),
                    ),
                ],
              ),
            ),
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

enum _Slot { body, tabs }

/// The body over the tab bar. A keyboard that covers the end of both takes its room from the body
/// alone, and only what is more than the tab bar's: the tab bar is under the keyboard then.
class _BodyAndTabs extends w.MultiChildLayoutDelegate {
  _BodyAndTabs({required this.covered});
  final double covered;

  @override
  void performLayout(w.Size size) {
    final width = w.BoxConstraints.tightFor(width: size.width);
    final tabs = hasChild(_Slot.tabs)
        ? layoutChild(_Slot.tabs, width.copyWith(maxHeight: size.height)).height
        : 0.0;
    final body = math.max(0.0, size.height - math.max(tabs, covered));
    layoutChild(_Slot.body, width.tighten(height: body));
    if (tabs > 0) positionChild(_Slot.tabs, w.Offset(0, size.height - tabs));
  }

  @override
  bool shouldRelayout(_BodyAndTabs old) => old.covered != covered;
}

/// Ends [child] above an on-screen keyboard, and tells it that this is done.
class _AboveKeyboard extends w.StatelessWidget {
  const _AboveKeyboard({required this.child});
  final w.Widget child;

  @override
  w.Widget build(w.BuildContext context) => w.Padding(
    padding: w.EdgeInsets.only(
      bottom: w.MediaQuery.viewInsetsOf(context).bottom,
    ),
    child: w.MediaQuery.removeViewInsets(
      context: context,
      removeBottom: true,
      child: child,
    ),
  );
}
