import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' show SemanticsRole;

import 'package:flutter/widgets.dart';

import 'badges.dart' show BannerTone;
import 'defaults.dart';
import 'glass.dart';
import 'labels.dart';
import 'overlay_scope.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/types.dart';
import 'tone_mark.dart';

/// How a [ModalPanel] comes in: from the bottom, scaled, from the side reading starts, or only
/// fading. Not exported.
enum PanelEntry { sheet, dialog, side, fade }

class _PanelRoute extends PopupRoute<void> {
  _PanelRoute({
    required Widget content,
    required this.dismissible,
    required this.dismissOnPressOutside,
    required this.scrim,
    required this.label,
    required this.duration,
    required this.curve,
    required this.pressScale,
    required this.entry,
    this.onBack,
  }) : _content = ValueNotifier<Widget>(content);
  final ValueNotifier<Widget> _content;
  bool _disposed = false;
  bool dismissible, dismissOnPressOutside;
  Color scrim;
  String label;
  final Duration duration;
  final Curve curve;

  /// How small a dialog starts as it scales in.
  final double pressScale;
  final PanelEntry entry;

  /// What Back and Escape do in place of closing the panel.
  VoidCallback? onBack;
  @override
  Color get barrierColor => scrim;
  @override
  bool get barrierDismissible => dismissible && dismissOnPressOutside;
  @override
  String get barrierLabel => label;
  @override
  Duration get transitionDuration => duration;
  @override
  Widget buildPage(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
  ) => PopScope(
    canPop: dismissible && onBack == null,
    onPopInvokedWithResult: (popped, _) {
      if (!popped && dismissible) onBack?.call();
    },
    child: ValueListenableBuilder<Widget>(
      valueListenable: _content,
      builder: (_, child, _) => child,
    ),
  );

  // A press outside goes the way of Back, but closes the panel from any of its screens.
  @override
  Widget buildModalBarrier() => onBack == null
      ? super.buildModalBarrier()
      : AnimatedModalBarrier(
          color: animation!.drive(
            ColorTween(
              begin: scrim.withValues(alpha: 0),
              end: scrim,
            ).chain(CurveTween(curve: barrierCurve)),
          ),
          dismissible: barrierDismissible,
          semanticsLabel: barrierLabel,
          barrierSemanticsDismissible: semanticsDismissible,
          onDismiss: () {
            if (isCurrent) navigator?.pop();
          },
        );
  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    final curve = animation.drive(CurveTween(curve: this.curve));
    if (entry == PanelEntry.sheet || entry == PanelEntry.side) {
      return SlideTransition(
        textDirection: Directionality.of(context),
        position: curve.drive(
          Tween(
            begin: entry == PanelEntry.side
                ? const Offset(-1, 0)
                : const Offset(0, 1),
            end: Offset.zero,
          ),
        ),
        child: child,
      );
    }
    if (entry == PanelEntry.fade) {
      return FadeTransition(opacity: curve, child: child);
    }
    return FadeTransition(
      opacity: curve,
      child: ScaleTransition(
        scale: curve.drive(Tween(begin: pressScale, end: 1.0)),
        child: child,
      ),
    );
  }

  void update(
    Widget body,
    bool allow,
    bool allowOutside,
    Color color,
    String name,
    VoidCallback? back,
  ) {
    if (_disposed) return;
    final routeChanged =
        (onBack == null) != (back == null) ||
        dismissible != allow ||
        dismissOnPressOutside != allowOutside ||
        scrim != color ||
        label != name;
    _content.value = body;
    onBack = back;
    if (routeChanged) {
      dismissible = allow;
      dismissOnPressOutside = allowOutside;
      scrim = color;
      label = name;
      changedExternalState();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _content.dispose();
    super.dispose();
  }
}

/// Synchronizes the declarative open flag to the route that owns focus, the barrier and Back: what
/// a sheet and a dialog are, an AppShell's drawer, a Lightbox and a Tour. Not exported.
class ModalPanel extends StatefulWidget {
  const ModalPanel({
    super.key,
    required this.open,
    required this.onClose,
    required this.child,
    required this.entry,
    this.dismissible = true,
    this.dismissOnPressOutside = true,
    this.glass = false,
    this.dims = true,
    this.onBack,
    required this.closeLabel,
  });
  final PanelEntry entry;

  /// What Back and Escape do in place of closing a panel that shows more than one screen.
  final VoidCallback? onBack;

  /// Whether the scrim is over the page. A panel that draws one of its own has none.
  final bool dims;
  final bool open, dismissible, dismissOnPressOutside, glass;
  final VoidCallback onClose;
  final String closeLabel;
  final Widget child;
  @override
  State<ModalPanel> createState() => _ModalPanelState();
}

class _ModalPanelState extends State<ModalPanel> {
  _PanelRoute? _route;
  bool _dismissed = false;
  bool _syncScheduled = false;

  Widget? _lastChild;
  AcmeThemeData? _lastTheme;
  ComponentDefaults? _lastDefaults;
  BuiltInLabels? _lastLabels;
  bool? _lastPreview;
  bool? _lastTestSettings;
  bool? _lastCovers;
  bool? _lastDismissible, _lastDismissOnPressOutside;
  Color? _lastScrim;
  String? _lastCloseLabel;
  VoidCallback? _lastOnBack;
  ModalRoute<Object?>? _lastOwner;

  late Widget _pendingContent;
  late AcmeThemeData _pendingTheme;
  late ComponentDefaults _pendingDefaults;
  late BuiltInLabels _pendingLabels;
  bool? _pendingPreview;
  bool? _pendingTestSettings;
  late bool _pendingCovers;
  ModalRoute<Object?>? _pendingOwner;

  @override
  void didUpdateWidget(ModalPanel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!oldWidget.open && widget.open) _dismissed = false;
  }

  static void _remove(_PanelRoute route) {
    final nav = route.navigator;
    if (nav == null || !route.isActive) return;
    if (route.isCurrent) {
      nav.pop();
    } else {
      nav.removeRoute(route);
    }
  }

  @override
  void dispose() {
    final route = _route;
    _route = null;
    if (route != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _remove(route));
    }
    super.dispose();
  }

  Color _scrim(AcmeThemeData theme) => widget.dims
      ? theme.colors.scrim
      : theme.colors.scrim.withValues(alpha: 0);

  void _recordSynced() {
    _lastChild = widget.child;
    _lastTheme = _pendingTheme;
    _lastDefaults = _pendingDefaults;
    _lastLabels = _pendingLabels;
    _lastPreview = _pendingPreview;
    _lastTestSettings = _pendingTestSettings;
    _lastCovers = _pendingCovers;
    _lastDismissible = widget.dismissible;
    _lastDismissOnPressOutside = widget.dismissOnPressOutside;
    _lastScrim = _scrim(_pendingTheme);
    _lastCloseLabel = widget.closeLabel;
    _lastOnBack = widget.onBack;
    _lastOwner = _pendingOwner;
  }

  void _sync() {
    _syncScheduled = false;
    if (!mounted) return;
    var route = _route;
    if (!widget.open) {
      if (route != null) {
        _route = null;
        _remove(route);
      }
      return;
    }
    if (route != null) {
      if (_lastCovers != _pendingCovers || _lastOwner != _pendingOwner) {
        if (route.navigator case final navigator?) {
          GlassSheetLayers.forNavigator(navigator)
              .setSheet(route, _pendingOwner, _pendingCovers);
        }
      }
      route.update(
        _pendingContent,
        widget.dismissible,
        widget.dismissOnPressOutside,
        _scrim(_pendingTheme),
        widget.closeLabel,
        widget.onBack,
      );
      _recordSynced();
    } else if (!_dismissed) {
      route = _PanelRoute(
        content: _pendingContent,
        dismissible: widget.dismissible,
        dismissOnPressOutside: widget.dismissOnPressOutside,
        scrim: _scrim(_pendingTheme),
        label: widget.closeLabel,
        duration: _pendingTheme.reducedMotion
            ? Duration.zero
            : widget.entry == PanelEntry.sheet ||
                  widget.entry == PanelEntry.side
            ? _pendingTheme.motion.durationSlow
            : _pendingTheme.motion.durationNormal,
        curve: _pendingTheme.motion.easingEnter,
        pressScale: _pendingTheme.motion.pressScale,
        entry: widget.entry,
        onBack: widget.onBack,
      );
      _route = route;
      _recordSynced();
      final presented = route;
      final owner = _pendingOwner;
      final navigator = Navigator.of(context);
      final layers = GlassSheetLayers.forNavigator(navigator);
      layers.setSheet(presented, owner, _pendingCovers);
      presented.completed.then((_) => layers.setSheet(presented, owner, false));
      navigator.push(presented).then((_) {
        if (!mounted || _route != route) return;
        _route = null;
        _dismissed = true;
        widget.onClose();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context),
        defaults = Defaults.of(context),
        labels = Labels.of(context),
        preview = GlassPreviewOverride.of(context),
        testSettings = GlassTestSettings.of(context);
    final owner = ModalRoute.of(context);
    // All panels share the native power and accessibility signal. Reserve the layer before
    // pushing so that enabling blur while a sheet is up cannot double-filter a frame.
    final covers =
        widget.glass &&
        preview != false &&
        testSettings != false &&
        !MediaQuery.highContrastOf(context);
    final unchanged =
        _route != null &&
        widget.open &&
        identical(_lastChild, widget.child) &&
        _lastTheme == theme &&
        identical(_lastDefaults, defaults) &&
        identical(_lastLabels, labels) &&
        _lastPreview == preview &&
        _lastTestSettings == testSettings &&
        _lastCovers == covers &&
        _lastDismissible == widget.dismissible &&
        _lastDismissOnPressOutside == widget.dismissOnPressOutside &&
        _lastScrim == _scrim(theme) &&
        _lastCloseLabel == widget.closeLabel &&
        _lastOnBack == widget.onBack &&
        identical(_lastOwner, owner);
    final idle = !widget.open && _route == null;
    if (idle || unchanged) return const SizedBox.shrink();

    Widget body = widget.child;
    if (preview != null) {
      body = GlassPreviewOverride(blur: preview, child: body);
    }
    if (testSettings != null) {
      body = GlassTestSettings(allowed: testSettings, child: body);
    }
    // The route is drawn above the app's navigator, outside the widgets around this one, so it
    // takes their theme, defaults and labels along. It shows them a frame after this build,
    // which a field in it has to know.
    _pendingContent = ContentLag(
      frames: ContentLag.of(context) + 1,
      child: AcmeTheme(
        brightness: theme.brightness,
        input: theme.input,
        contrast: theme.contrast,
        motion: theme.reducedMotion
            ? MotionPreference.reduced
            : MotionPreference.standard,
        theme: theme.tokens,
        fontFamily: theme.fontFamily,
        child: Defaults(
          value: defaults,
          child: LabelsScope(value: labels, child: body),
        ),
      ),
    );
    _pendingTheme = theme;
    _pendingDefaults = defaults;
    _pendingLabels = labels;
    _pendingPreview = preview;
    _pendingTestSettings = testSettings;
    _pendingCovers = covers;
    _pendingOwner = owner;
    if (!_syncScheduled) {
      _syncScheduled = true;
      WidgetsBinding.instance.addPostFrameCallback((_) => _sync());
    }
    return const SizedBox.shrink();
  }
}

class BottomSheet extends StatelessWidget {
  const BottomSheet({
    super.key,
    required this.open,
    required this.onClose,
    this.title,
    this.closeLabel,
    required this.child,
    this.surface = Surface.solid,
    this.tall = false,
  });
  final bool open, tall;
  final String? title;

  /// What a screen reader says for the area outside the sheet: the `close` of the closest
  /// [Labels] unless set.
  final String? closeLabel;
  final VoidCallback onClose;
  final Surface surface;
  final Widget child;
  @override
  Widget build(BuildContext context) => SheetPanel(
    open: open,
    onClose: onClose,
    title: title,
    closeLabel: closeLabel,
    surface: surface,
    tall: tall,
    child: child,
  );
}

/// A [BottomSheet], and what one with more than one screen needs, as a Menu with submenus is. Not
/// exported.
class SheetPanel extends StatelessWidget {
  const SheetPanel({
    super.key,
    required this.open,
    required this.onClose,
    required this.child,
    this.title,
    this.titleKey,
    this.closeLabel,
    this.surface = Surface.solid,
    this.tall = false,
    this.onBack,
    this.header,
  });
  final bool open, tall;
  final VoidCallback onClose;
  final String? title, closeLabel;

  /// Finds the title, to take a screen reader to it.
  final GlobalKey? titleKey;
  final Surface surface;

  /// What Back and Escape do, and a screen reader's way out, in place of closing the sheet. A press
  /// outside and a drag down close it all the same.
  final VoidCallback? onBack;

  /// Between the title and [child], and not scrolled with it.
  final Widget? header;
  final Widget child;
  @override
  Widget build(BuildContext context) => ModalPanel(
    open: open,
    onClose: onClose,
    entry: PanelEntry.sheet,
    glass: surface == Surface.glass,
    closeLabel: closeLabel ?? Labels.of(context).close,
    onBack: onBack,
    child: _SheetBody(
      title: title,
      titleKey: titleKey,
      surface: surface,
      tall: tall,
      onBack: onBack,
      header: header,
      child: child,
    ),
  );
}

class _SheetBody extends StatefulWidget {
  const _SheetBody({
    this.title,
    required this.child,
    required this.surface,
    required this.tall,
    this.titleKey,
    this.onBack,
    this.header,
  });
  final String? title;
  final GlobalKey? titleKey;
  final VoidCallback? onBack;
  final Widget? header;
  final Widget child;
  final Surface surface;
  final bool tall;
  @override
  State<_SheetBody> createState() => _SheetBodyState();
}

class _SheetBodyState extends State<_SheetBody>
    with SingleTickerProviderStateMixin {
  final _panel = GlobalKey();
  final _drag = ValueNotifier<double>(0);
  late final _settleController = AnimationController(vsync: this)
    ..addListener(_onSettleTick);
  double _settleStart = 0;

  @override
  void dispose() {
    _settleController.dispose();
    _drag.dispose();
    super.dispose();
  }

  void _onSettleTick() {
    _drag.value = _settleStart * (1 - _settleController.value);
  }

  double get _height => _panel.currentContext?.size?.height ?? 1;
  void _move(double delta) {
    if (_settleController.isAnimating) _settleController.stop();
    final next = (_drag.value + delta).clamp(0.0, _height);
    if (next != _drag.value) {
      _drag.value = next;
    }
  }

  void _settle([double velocity = 0]) {
    if (_drag.value == 0) return;
    if (_drag.value > _height / 4 || velocity > 1000) {
      Navigator.of(context).pop();
      return;
    }
    final theme = AcmeTheme.of(context);
    if (theme.reducedMotion) {
      _drag.value = 0;
      return;
    }
    _settleStart = _drag.value;
    _settleController.duration = theme.motion.durationFast;
    _settleController.forward(from: 0);
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context),
        c = theme.colors,
        radius = BorderRadius.circular(theme.radius.xl);
    final body = Column(
      mainAxisSize: widget.tall ? MainAxisSize.max : MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(
          child: Container(
            margin: EdgeInsets.only(
              top: theme.space.s2,
              bottom: theme.space.s3,
            ),
            width: theme.space.s8 + theme.space.s1,
            height: theme.space.s1,
            decoration: BoxDecoration(
              color: c.sheetHandle,
              borderRadius: BorderRadius.circular(theme.radius.full),
            ),
          ),
        ),
        if (widget.title case final title?)
          Padding(
            padding: EdgeInsets.fromLTRB(
              theme.space.s4,
              theme.space.s1,
              theme.space.s4,
              theme.space.s3,
            ),
            child: Semantics(
              key: widget.titleKey,
              header: true,
              namesRoute: true,
              child: Text(
                title,
                style: theme.text(theme.typography.heading, c.textPrimary),
              ),
            ),
          ),
        if (widget.header case final header?)
          Padding(
            padding: EdgeInsets.symmetric(horizontal: theme.space.s4),
            child: header,
          ),
        Flexible(
          fit: widget.tall ? FlexFit.tight : FlexFit.loose,
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              theme.space.s4,
              0,
              theme.space.s4,
              theme.space.s4,
            ),
            child: widget.tall
                ? widget.child
                : SingleChildScrollView(
                    physics: const ClampingScrollPhysics(),
                    child: widget.child,
                  ),
          ),
        ),
      ],
    );
    final panel = RepaintBoundary(
      child: widget.surface == Surface.glass
          ? GlassPanel(radius: radius, sheet: true, child: body)
          : DecoratedBox(
              decoration: BoxDecoration(
                color: c.sheetBackground,
                borderRadius: radius,
                boxShadow: [theme.shadow.overlay.toBoxShadow()],
              ),
              child: body,
            ),
    );
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          theme.space.s2,
          theme.space.s2,
          theme.space.s2,
          MediaQuery.viewInsetsOf(context).bottom + theme.space.s2,
        ),
        child: Align(
          alignment: Alignment.bottomCenter,
          child: FractionallySizedBox(
            widthFactor: 1,
            heightFactor: widget.tall ? 0.9 : null,
            child: ValueListenableBuilder<double>(
              valueListenable: _drag,
              builder: (_, dy, child) =>
                  Transform.translate(offset: Offset(0, dy), child: child),
              child: Semantics(
                scopesRoute: true,
                explicitChildNodes: true,
                onDismiss: widget.onBack ?? () => Navigator.of(context).pop(),
                child: NotificationListener<ScrollNotification>(
                  onNotification: (notice) {
                    if (notice is OverscrollNotification &&
                        notice.dragDetails != null &&
                        notice.metrics.axis == Axis.vertical) {
                      if (notice.overscroll < 0) {
                        _move(-notice.overscroll);
                      } else if (notice.overscroll > 0 && _drag.value > 0) {
                        _move(-math.min(_drag.value, notice.overscroll));
                      }
                    } else if (notice is ScrollUpdateNotification &&
                        notice.dragDetails != null &&
                        notice.metrics.axis == Axis.vertical &&
                        _drag.value > 0) {
                      final delta = notice.scrollDelta ?? 0;
                      if (delta > 0) {
                        final consumed = math.min(_drag.value, delta);
                        _move(-consumed);
                        if (notice.context case final ctx?) {
                          Scrollable.maybeOf(ctx)?.position
                              .correctBy(-consumed);
                        }
                      }
                    }
                    if (notice is ScrollEndNotification) {
                      _settle(notice.dragDetails?.primaryVelocity ?? 0);
                    }
                    return false;
                  },
                  child: GestureDetector(
                    key: _panel,
                    // The sheet already exposes a semantic dismiss action. A second gesture
                    // node here would absorb the names and actions of the controls it wraps.
                    excludeFromSemantics: true,
                    behavior: HitTestBehavior.opaque,
                    onVerticalDragUpdate: (d) => _move(d.primaryDelta ?? 0),
                    onVerticalDragEnd: (d) => _settle(d.primaryVelocity ?? 0),
                    onVerticalDragCancel: _settle,
                    child: panel,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class Dialog extends StatelessWidget {
  const Dialog({
    super.key,
    required this.open,
    required this.title,
    required this.onClose,
    this.description,
    this.child,
    this.actions = const [],
    this.dismissible = true,
    this.dismissOnPressOutside = true,
    this.closeLabel,
  });
  final bool open, dismissible;

  /// Whether a press on the scrim closes it, while it is [dismissible]. Turn it off for a form that
  /// a stray press should not lose: Escape and Back still close it.
  final bool dismissOnPressOutside;
  final String title;

  /// What a screen reader says for the area outside the dialog: the `close` of the closest
  /// [Labels] unless set.
  final String? closeLabel;
  final String? description;
  final Widget? child;
  final List<Widget> actions;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    return ModalPanel(
      open: open,
      onClose: onClose,
      entry: PanelEntry.dialog,
      dismissible: dismissible,
      dismissOnPressOutside: dismissOnPressOutside,
      closeLabel: closeLabel ?? Labels.of(context).close,
      // In the route, whose room is the screen's: the page may have none left for a keyboard.
      child: _DialogRoom(
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: c.dialogBackground,
            borderRadius: BorderRadius.circular(theme.radius.xl),
            border: Border.all(
              color: c.dialogBorder,
              width: theme.border.widthThin,
            ),
            boxShadow: [theme.shadow.overlay.toBoxShadow()],
          ),
          child: Semantics(
            scopesRoute: true,
            explicitChildNodes: true,
            role: SemanticsRole.dialog,
            child: Padding(
              padding: EdgeInsets.all(theme.space.s6),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: theme.space.s4,
                children: [
                  Semantics(
                    namesRoute: true,
                    header: true,
                    child: Text(
                      title,
                      style: theme.text(theme.typography.title, c.dialogTitle),
                    ),
                  ),
                  if (description != null || child != null)
                    Flexible(
                      child: SingleChildScrollView(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: theme.space.s3,
                          children: [
                            if (description case final text?)
                              Text(
                                text,
                                style: theme.text(
                                  theme.typography.body,
                                  c.dialogText,
                                ),
                              ),
                            ?child,
                          ],
                        ),
                      ),
                    ),
                  if (actions.isNotEmpty)
                    Wrap(
                      alignment: WrapAlignment.end,
                      spacing: theme.space.s2,
                      runSpacing: theme.space.s2,
                      children: actions,
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Holds a dialog in the middle of what the screen and an on-screen keyboard leave it.
class _DialogRoom extends StatelessWidget {
  const _DialogRoom({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), edge = theme.space.s4;
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          edge,
          edge,
          edge,
          MediaQuery.viewInsetsOf(context).bottom + edge,
        ),
        child: Center(
          child: LayoutBuilder(
            // The dialog's body gives way first. Beside a keyboard on a phone on its side it would
            // give way entirely, so from there on all of the dialog scrolls.
            builder: (_, constraints) => SingleChildScrollView(
              primary: false,
              // Its shadow reaches past it.
              clipBehavior: Clip.none,
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxWidth: theme.sizes.dialog,
                  maxHeight: math.max(
                    constraints.maxHeight,
                    theme.space.s16 * 4,
                  ),
                ),
                child: child,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// What a [Toast] reports: something that went well, that went wrong, or neither.
enum ToastTone { neutral, info, success, warning, danger }

class ToastAction {
  const ToastAction({required this.label, required this.onPressed});
  final String label;
  final VoidCallback onPressed;
}

class Toast extends StatefulWidget {
  const Toast({
    super.key,
    required this.open,
    required this.message,
    required this.onClose,
    this.action,
    this.duration,
    this.tone,
  });
  final bool open;
  final String message;
  final VoidCallback onClose;
  final ToastAction? action;

  /// What it reports: each tone but `neutral` puts its own mark before the message. A screen
  /// reader reads the message alone, so say there what went wrong. Without one, it is the closest
  /// [Defaults]' or `neutral`.
  final ToastTone? tone;

  /// How long the toast stays. Without one, it is the theme's `motion.duration-toast`.
  final Duration? duration;
  @override
  State<Toast> createState() => _ToastState();
}

class _ToastState extends State<Toast>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  final _overlay = OverlayPortalController();
  late final _animation = AnimationController(vsync: this);
  Timer? _timer;
  Duration? _motion;
  Duration _stays = Duration.zero;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  // A keyboard that comes or goes, which a page that makes room for it does not tell its content.
  @override
  void didChangeMetrics() {
    if (_overlay.isShowing) setState(() {});
  }

  /// How much of the overlay's bottom a keyboard covers. The toast is drawn in the overlay and not
  /// in the page, whose own MediaQuery may count the keyboard no more.
  double get _keyboard =>
      Overlay.maybeOf(context)?.context
          .getInheritedWidgetOfExactType<MediaQuery>()
          ?.data
          .viewInsets
          .bottom ??
      0;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final theme = AcmeTheme.of(context);
    final motion = theme.duration(theme.motion.durationNormal);
    final stays = widget.duration ?? theme.motion.durationToast;
    if (_motion != motion || _stays != stays) {
      _motion = motion;
      _stays = stays;
      _animation.duration = motion;
      _schedule();
    }
  }

  @override
  void didUpdateWidget(Toast old) {
    super.didUpdateWidget(old);
    _stays = widget.duration ?? AcmeTheme.of(context).motion.durationToast;
    if (widget.open != old.open ||
        widget.message != old.message ||
        widget.duration != old.duration) {
      _schedule();
    }
  }

  void _schedule() {
    _timer?.cancel();
    if (widget.open && _stays > Duration.zero) {
      _timer = Timer(_stays, () => widget.onClose());
    }
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      if (widget.open) {
        _overlay.show();
        _animation.forward();
      } else if (_overlay.isShowing) {
        try {
          await _animation.reverse().orCancel;
          if (mounted && !widget.open) _overlay.hide();
        } on TickerCanceled {
          // A newly opened toast supersedes the exit animation.
        }
      }
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    _animation.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final mark = switch (widget.tone ??
        Defaults.of(context).toast.tone ??
        ToastTone.neutral) {
      ToastTone.neutral => null,
      ToastTone.info => (BannerTone.info, c.toastInfo),
      ToastTone.success => (BannerTone.success, c.toastSuccess),
      ToastTone.warning => (BannerTone.warning, c.toastWarning),
      ToastTone.danger => (BannerTone.danger, c.toastDanger),
    };
    final body = Semantics(
      liveRegion: true,
      container: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: c.toastBackground,
          borderRadius: BorderRadius.circular(theme.radius.lg),
          boxShadow: [theme.shadow.raised.toBoxShadow()],
        ),
        child: Padding(
          padding: EdgeInsets.symmetric(
            horizontal: theme.space.s4,
            vertical: theme.space.s3,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: theme.space.s3,
            children: [
              Flexible(
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  spacing: theme.space.s2,
                  children: [
                    if (mark case (final tone, final color))
                      ToneMark(tone: tone, color: color, on: c.toastBackground),
                    Flexible(
                      child: Text(
                        widget.message,
                        style: theme.text(theme.typography.detail, c.toastText),
                      ),
                    ),
                  ],
                ),
              ),
              if (widget.action case final action?)
                Semantics(
                  button: true,
                  child: Pressable(
                    alignment: AlignmentDirectional.center,
                    onPressed: () {
                      action.onPressed();
                      widget.onClose();
                    },
                    builder: (_, _) => Center(
                      child: Text(
                        action.label,
                        style: theme.text(
                          theme.typography.label,
                          c.toastAction,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
    final curved = _animation.drive(
      CurveTween(curve: theme.motion.easingEnter),
    );
    return OverlayPortal(
      controller: _overlay,
      overlayChildBuilder: (_) => SafeArea(
        child: Align(
          alignment: Alignment.bottomCenter,
          child: Padding(
            padding:
                EdgeInsets.all(theme.space.s4) +
                EdgeInsets.only(bottom: _keyboard),
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: theme.sizes.toast),
              child: FadeTransition(
                opacity: curved,
                child: SlideTransition(
                  position: curved.drive(
                    Tween(begin: const Offset(0, 0.25), end: Offset.zero),
                  ),
                  child: body,
                ),
              ),
            ),
          ),
        ),
      ),
      child: const SizedBox.shrink(),
    );
  }
}
