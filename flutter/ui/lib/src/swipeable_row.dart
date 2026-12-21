import 'package:flutter/widgets.dart' as w;

import 'haptics.dart';
import 'icon.dart';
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

enum _SwipeReveal { none, leading, trailing }

/// Touch list row revealing leading and trailing swipe actions with haptic
/// threshold feedback.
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

class _SwipeableRowState extends w.State<SwipeableRow> {
  _SwipeReveal _reveal = _SwipeReveal.none;
  double _dragAccum = 0;

  w.Widget _buildAction(AcmeThemeData theme, SwipeAction action) {
    final colors = theme.colors;
    final bg = action.tone == SwipeActionTone.danger
        ? colors.swipeDangerBg
        : colors.swipeAccentBg;
    final fg = action.tone == SwipeActionTone.danger
        ? colors.swipeDangerText
        : colors.swipeAccentText;
    return w.Semantics(
      button: true,
      label: action.label,
      child: w.GestureDetector(
        onTap: () {
          triggerAcmeHaptic(AcmeHaptic.selection);
          widget.onAction?.call(action.id);
          setState(() => _reveal = _SwipeReveal.none);
        },
        child: w.Container(
          color: bg,
          padding: w.EdgeInsets.symmetric(
            horizontal: theme.space.s3,
            vertical: theme.space.s3,
          ),
          child: w.Row(
            mainAxisSize: w.MainAxisSize.min,
            spacing: theme.space.s1,
            children: [
              if (action.icon != null)
                Icon(action.icon!, size: IconSize.sm, color: fg),
              w.Text(
                action.label,
                style: theme.text(theme.typography.label, fg),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final colors = theme.colors;

    return w.Semantics(
      container: true,
      label: widget.label,
      child: w.GestureDetector(
        onHorizontalDragUpdate: (details) => _dragAccum += details.delta.dx,
        onHorizontalDragEnd: (_) {
          if (_dragAccum > 48 && widget.leadingActions.isNotEmpty) {
            triggerAcmeHaptic(AcmeHaptic.impactLight);
            setState(() => _reveal = _SwipeReveal.leading);
          } else if (_dragAccum < -48 && widget.trailingActions.isNotEmpty) {
            triggerAcmeHaptic(AcmeHaptic.impactLight);
            setState(() => _reveal = _SwipeReveal.trailing);
          } else {
            setState(() => _reveal = _SwipeReveal.none);
          }
          _dragAccum = 0;
        },
        child: w.ClipRRect(
          borderRadius: w.BorderRadius.circular(theme.radius.md),
          child: w.Container(
            decoration: w.BoxDecoration(
              color: colors.backgroundSurface,
              borderRadius: w.BorderRadius.circular(theme.radius.md),
              border: w.Border.all(
                color: colors.borderDefault,
                width: theme.border.widthThin,
              ),
            ),
            child: w.Row(
              children: [
                if (_reveal == _SwipeReveal.leading)
                  for (final action in widget.leadingActions)
                    _buildAction(theme, action),
                w.Expanded(
                  child: w.Padding(
                    padding: w.EdgeInsets.symmetric(
                      horizontal: theme.space.s3,
                      vertical: theme.space.s3,
                    ),
                    child: widget.child,
                  ),
                ),
                if (_reveal == _SwipeReveal.trailing)
                  for (final action in widget.trailingActions)
                    _buildAction(theme, action),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
