import 'package:flutter/semantics.dart' show CustomSemanticsAction;
import 'package:flutter/widgets.dart' as w;

import 'haptics.dart';
import 'icon.dart';
import 'pressable.dart';
import 'springs.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Visual tone of a [SwipeAction].
enum SwipeActionTone { accent, danger }

/// One leading or trailing action revealed by a [SwipeableRow].
@w.immutable
final class SwipeAction {
  const SwipeAction({
    required this.id,
    required this.label,
    this.icon,
    this.tone = SwipeActionTone.accent,
  });

  final String id;
  final String label;
  final IconName? icon;
  final SwipeActionTone tone;
}

/// How fast a finger leaves to have meant a flick, as the framework's own drawer has it.
const _flick = 365.0;

/// Touch list row that moves with the finger and shows the actions behind it: the
/// [leadingActions] at the side reading starts, the [trailingActions] at the other. Let go past
/// half their width, or with a flick, it stays open; a press on it or one of the actions closes
/// it. Assistive technology has every action without a swipe.
class SwipeableRow extends w.StatefulWidget {
  const SwipeableRow({
    super.key,
    required this.label,
    this.leadingActions = const [],
    this.trailingActions = const [],
    this.onAction,
    required this.child,
  });

  final String label;
  final List<SwipeAction> leadingActions;
  final List<SwipeAction> trailingActions;
  final w.ValueChanged<String>? onAction;
  final w.Widget child;

  @override
  w.State<SwipeableRow> createState() => _SwipeableRowState();
}

class _SwipeableRowState extends w.State<SwipeableRow>
    with w.SingleTickerProviderStateMixin {
  /// How far the row is moved toward the end of the line: over the leading actions when above 0,
  /// over the trailing ones when below.
  late final _shift = w.AnimationController.unbounded(vsync: this)
    ..addListener(_moved);
  final _leading = w.GlobalKey(), _trailing = w.GlobalKey();

  /// Where the finger has the row, without what holds it back past the actions.
  double _finger = 0;
  bool _past = false;

  /// Which actions are in sight: 1 the leading, -1 the trailing, 0 none.
  int _side = 0;

  int get _towardEnd =>
      w.Directionality.of(context) == w.TextDirection.ltr ? 1 : -1;

  double _widthOf(int side) {
    final key = side > 0 ? _leading : _trailing;
    return key.currentContext?.size?.width ?? 0;
  }

  @override
  void didUpdateWidget(SwipeableRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    final gone = _side > 0
        ? widget.leadingActions.isEmpty
        : widget.trailingActions.isEmpty;
    if (_side != 0 && gone) _shift.value = 0;
  }

  @override
  void dispose() {
    _shift.dispose();
    super.dispose();
  }

  void _moved() {
    final side = _shift.value.abs() < 0.5 ? 0 : _shift.value.sign.toInt();
    if (side != _side) setState(() => _side = side);
  }

  void _start(w.DragStartDetails _) {
    _shift.stop();
    _finger = _shift.value;
    _past = _isPast(_finger);
  }

  bool _isPast(double shift) =>
      shift != 0 && shift.abs() > _widthOf(shift.sign.toInt()) / 2;

  void _drag(w.DragUpdateDetails drag) {
    _finger += drag.primaryDelta! * _towardEnd;
    final width = _widthOf(_finger.sign.toInt());
    final over = _finger.abs() - width;
    // Past the actions it follows less and less, and not at all to a side without any.
    _shift.value = width == 0
        ? 0
        : over > 0
        ? _finger.sign * (width + over / 4)
        : _finger;
    final past = _isPast(_shift.value);
    if (past && !_past) triggerAcmeHaptic(AcmeHaptic.impactLight);
    _past = past;
  }

  void _end(w.DragEndDetails drag) {
    final velocity = (drag.primaryVelocity ?? 0) * _towardEnd;
    final side = _shift.value.sign.toInt();
    final open = velocity.abs() > _flick
        ? velocity.sign == side
        : _isPast(_shift.value);
    _settle(open ? side : 0, velocity);
  }

  void _settle(int side, [double velocity = 0]) => springTo(
    _shift,
    side * _widthOf(side),
    AcmeTheme.of(context),
    velocity: velocity,
  );

  void _act(SwipeAction action) {
    triggerAcmeHaptic(AcmeHaptic.selection);
    widget.onAction?.call(action.id);
    _settle(0);
  }

  w.Widget _action(AcmeThemeData theme, SwipeAction action) {
    final c = theme.colors;
    final danger = action.tone == SwipeActionTone.danger;
    final ink = danger ? c.swipeDangerText : c.swipeAccentText;
    return w.Semantics(
      container: true,
      excludeSemantics: true,
      button: true,
      label: action.label,
      onTap: () => _act(action),
      child: Pressable(
        onPressed: () => _act(action),
        minTarget: false,
        builder: (_, _) => w.Container(
          constraints: w.BoxConstraints(minWidth: theme.sizes.targetMin),
          height: double.infinity,
          color: danger ? c.swipeDangerBg : c.swipeAccentBg,
          padding: w.EdgeInsets.symmetric(horizontal: theme.space.s3),
          child: w.Row(
            mainAxisSize: w.MainAxisSize.min,
            mainAxisAlignment: w.MainAxisAlignment.center,
            spacing: theme.space.s1,
            children: [
              if (action.icon case final icon?)
                Icon(icon, size: IconSize.sm, color: ink),
              w.Text(
                action.label,
                style: theme.text(theme.typography.label, ink),
              ),
            ],
          ),
        ),
      ),
    );
  }

  w.Widget _actions(
    AcmeThemeData theme,
    w.GlobalKey key,
    List<SwipeAction> actions,
    int side,
  ) => w.PositionedDirectional(
    top: 0,
    bottom: 0,
    start: side > 0 ? 0 : null,
    end: side < 0 ? 0 : null,
    // Behind the closed row they are neither read nor reached by the keys: the row has them as
    // actions of its own.
    child: w.Visibility(
      visible: _side == side,
      maintainState: true,
      maintainAnimation: true,
      maintainSize: true,
      child: w.Row(
        key: key,
        mainAxisSize: w.MainAxisSize.min,
        children: [for (final action in actions) _action(theme, action)],
      ),
    ),
  );

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final colors = theme.colors;
    final corner = w.BorderRadius.circular(theme.radius.md);

    return w.Semantics(
      container: true,
      explicitChildNodes: _side != 0,
      label: widget.label,
      customSemanticsActions: {
        for (final action in [
          ...widget.leadingActions,
          ...widget.trailingActions,
        ])
          CustomSemanticsAction(label: action.label): () => _act(action),
      },
      child: w.GestureDetector(
        excludeFromSemantics: true,
        onHorizontalDragStart: _start,
        onHorizontalDragUpdate: _drag,
        onHorizontalDragEnd: _end,
        onHorizontalDragCancel: () => _settle(0),
        child: w.Container(
          clipBehavior: w.Clip.antiAlias,
          decoration: w.BoxDecoration(
            color: colors.backgroundSurface,
            borderRadius: corner,
          ),
          foregroundDecoration: w.BoxDecoration(
            borderRadius: corner,
            border: w.Border.all(
              color: colors.borderDefault,
              width: theme.border.widthThin,
            ),
          ),
          child: w.Stack(
            children: [
              _actions(theme, _leading, widget.leadingActions, 1),
              _actions(theme, _trailing, widget.trailingActions, -1),
              w.AnimatedBuilder(
                animation: _shift,
                builder: (_, child) => w.Transform.translate(
                  offset: w.Offset(_shift.value * _towardEnd, 0),
                  child: child,
                ),
                child: w.GestureDetector(
                  excludeFromSemantics: true,
                  behavior: w.HitTestBehavior.opaque,
                  // A press on the open row closes it, and does nothing else.
                  onTap: _side == 0 ? null : () => _settle(0),
                  child: w.AbsorbPointer(
                    absorbing: _side != 0,
                    child: w.Container(
                      width: double.infinity,
                      color: colors.backgroundSurface,
                      padding: w.EdgeInsets.all(theme.space.s3),
                      child: widget.child,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
