import 'package:flutter/gestures.dart';
import 'package:flutter/semantics.dart' show CustomSemanticsAction;
import 'package:flutter/widgets.dart' as w;

import 'button.dart' show ControlSize;
import 'haptics.dart';
import 'icon.dart';
import 'indicators.dart';
import 'labels.dart';
import 'springs.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Touch pull-to-refresh container coordinating refresh indicators with token colors.
///
/// Pulling the content down from its top brings the indicator in, and letting go past the
/// threshold calls [onRefresh]; the app says how long it takes with [refreshing]. The content may
/// scroll by itself, be a part of a page that does, or not scroll at all. Assistive technology
/// has the refresh as an action.
class PullToRefresh extends w.StatefulWidget {
  const PullToRefresh({
    super.key,
    required this.refreshing,
    required this.onRefresh,
    this.label,
    required this.child,
  });

  final bool refreshing;
  final w.VoidCallback onRefresh;

  /// Names the refresh and its indicator: the `refresh` of the closest [Labels] unless set.
  final String? label;
  final w.Widget child;

  @override
  w.State<PullToRefresh> createState() => _PullToRefreshState();
}

class _PullToRefreshState extends w.State<PullToRefresh>
    with w.SingleTickerProviderStateMixin {
  /// How far in the indicator is: 1 where it stays while refreshing.
  late final _shown = w.AnimationController.unbounded(
    vsync: this,
    value: widget.refreshing ? 1 : 0,
  );

  /// How far the finger has pulled, while it does from the top of the content.
  double _pull = 0;
  bool _pulling = false;

  double get _threshold => AcmeTheme.of(context).space.s16;

  @override
  void didUpdateWidget(PullToRefresh oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.refreshing != widget.refreshing && !_pulling) _rest();
  }

  @override
  void dispose() {
    _shown.dispose();
    super.dispose();
  }

  void _rest([double velocity = 0]) => springTo(
    _shown,
    widget.refreshing ? 1 : 0,
    AcmeTheme.of(context),
    velocity: velocity,
  );

  void _start() {
    if (widget.refreshing) return;
    _pulling = true;
    _pull = 0;
  }

  void _by(double delta) {
    if (!_pulling) return;
    final before = _pull;
    _pull = (_pull + delta).clamp(0, double.infinity);
    if (before < _threshold && _pull >= _threshold) {
      triggerAcmeHaptic(AcmeHaptic.impactLight);
    }
    final way = _pull / _threshold;
    // Past the threshold it follows less, for the end of the way to be felt.
    _shown.value = way <= 1 ? way : 1 + (way - 1) / 4;
  }

  void _end({bool cancelled = false}) {
    if (!_pulling) return;
    _pulling = false;
    final refreshes = !cancelled && _pull >= _threshold;
    _pull = 0;
    if (refreshes) widget.onRefresh();
    // The app may answer with `refreshing` in the frame after.
    w.WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && !_pulling) _rest();
    });
    w.WidgetsBinding.instance.scheduleFrame();
  }

  /// A content that scrolls by itself has the drag, and tells of it. Pulled past its top it
  /// overscrolls where the platform holds it, and scrolls below 0 where it gives way.
  bool _heard(w.ScrollNotification notice) {
    if (notice.depth != 0 || notice.metrics.axis != w.Axis.vertical) {
      return false;
    }
    switch (notice) {
      case w.ScrollStartNotification(dragDetails: _?)
          when notice.metrics.extentBefore == 0:
        _start();
      case w.ScrollUpdateNotification(dragDetails: final drag?) ||
          w.OverscrollNotification(dragDetails: final drag?):
        if (_pull > 0 || notice.metrics.extentBefore == 0) {
          _by(drag.primaryDelta ?? 0);
        }
      // What moves now is no finger: it let go.
      case w.ScrollUpdateNotification() ||
          w.OverscrollNotification() ||
          w.ScrollEndNotification():
        _end();
      default:
    }
    return false;
  }

  /// Whether the page around the content is at its top, where a pull is not a scroll of it.
  bool _pageAtTop() =>
      (w.Scrollable.maybeOf(
            context,
            axis: w.Axis.vertical,
          )?.position.extentBefore ??
          0) ==
      0;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final label = widget.label ?? Labels.of(context).refresh;
    final size = theme.sizes.controlSm;

    return w.Semantics(
      container: true,
      explicitChildNodes: true,
      customSemanticsActions: widget.refreshing
          ? null
          : {CustomSemanticsAction(label: label): widget.onRefresh},
      child: w.Listener(
        // Before the drag hears of it, which ends the same way as one that is let go.
        onPointerCancel: (_) => _end(cancelled: true),
        child: w.RawGestureDetector(
          excludeFromSemantics: true,
          gestures: {
            _PullRecognizer:
                w.GestureRecognizerFactoryWithHandlers<_PullRecognizer>(
                  () => _PullRecognizer(debugOwner: this),
                  (pull) => pull
                    ..allowed = (() => !widget.refreshing && _pageAtTop())
                    ..onStart = ((_) => _start())
                    ..onUpdate = ((drag) => _by(drag.primaryDelta ?? 0))
                    ..onEnd = ((_) => _end())
                    ..onCancel = (() => _end(cancelled: true)),
                ),
          },
          child: w.NotificationListener<w.ScrollNotification>(
            onNotification: _heard,
            child: w.Stack(
              fit: w.StackFit.passthrough,
              children: [
                widget.child,
                w.Positioned.fill(
                  child: w.IgnorePointer(
                    child: w.ClipRect(
                      child: w.AnimatedBuilder(
                        animation: _shown,
                        builder: (_, indicator) => w.Align(
                          alignment: w.Alignment.topCenter,
                          child: w.Transform.translate(
                            offset: w.Offset(
                              0,
                              (size + theme.space.s3) * _shown.value - size,
                            ),
                            child: w.Visibility(
                              visible: _shown.value > 0.01,
                              maintainState: true,
                              child: widget.refreshing
                                  ? indicator!
                                  : w.Transform.rotate(
                                      angle: _shown.value * 3,
                                      child: indicator,
                                    ),
                            ),
                          ),
                        ),
                        child: w.Container(
                          width: size,
                          height: size,
                          alignment: w.Alignment.center,
                          decoration: w.BoxDecoration(
                            shape: w.BoxShape.circle,
                            color: c.backgroundSurface,
                            border: w.Border.all(
                              color: c.borderDefault,
                              width: theme.border.widthThin,
                            ),
                            boxShadow: [theme.shadow.raised.toBoxShadow()],
                          ),
                          child: widget.refreshing
                              ? w.Semantics(
                                  container: true,
                                  liveRegion: true,
                                  label: label,
                                  child: const Spinner(size: ControlSize.sm),
                                )
                              : Icon(
                                  IconName.rotateCw,
                                  size: IconSize.sm,
                                  color: c.textSecondary,
                                ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A drag that starts down, where one is [allowed]: any other is left to what scrolls around it.
class _PullRecognizer extends VerticalDragGestureRecognizer {
  _PullRecognizer({super.debugOwner});

  bool Function() allowed = () => true;

  @override
  bool hasSufficientGlobalDistanceToAccept(
    PointerDeviceKind pointerDeviceKind,
    double? deviceTouchSlop,
  ) =>
      globalDistanceMoved > 0 &&
      allowed() &&
      super.hasSufficientGlobalDistanceToAccept(
        pointerDeviceKind,
        deviceTouchSlop,
      );
}
