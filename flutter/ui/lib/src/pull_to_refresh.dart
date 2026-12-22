import 'package:flutter/widgets.dart' as w;

import 'haptics.dart';
import 'indicators.dart';
import 'labels.dart';
import 'text.dart';
import 'theme.dart';
import 'button.dart' show ControlSize;

/// Touch pull-to-refresh container coordinating refresh indicators with token colors.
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
  final String? label;
  final w.Widget child;

  @override
  w.State<PullToRefresh> createState() => _PullToRefreshState();
}

class _PullToRefreshState extends w.State<PullToRefresh> {
  double _pullDistance = 0;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final labels = Labels.of(context);
    final refreshLabel = widget.label ?? labels.refresh;

    return w.GestureDetector(
      onVerticalDragUpdate: (details) {
        if (!widget.refreshing && details.delta.dy > 0) {
          setState(() {
            _pullDistance = (_pullDistance + details.delta.dy).clamp(0, 120);
          });
        }
      },
      onVerticalDragEnd: (_) {
        if (_pullDistance >= 64 && !widget.refreshing) {
          triggerAcmeHaptic(AcmeHaptic.impactLight);
          widget.onRefresh();
        }
        setState(() => _pullDistance = 0);
      },
      child: w.Column(
        mainAxisSize: w.MainAxisSize.min,
        crossAxisAlignment: w.CrossAxisAlignment.stretch,
        spacing: theme.space.s2,
        children: [
          if (widget.refreshing || _pullDistance > 16)
            w.Semantics(
              label: refreshLabel,
              child: w.Container(
                color: theme.colors.backgroundSurface,
                padding: w.EdgeInsets.symmetric(
                  horizontal: theme.space.s3,
                  vertical: theme.space.s2,
                ),
                child: w.Row(
                  mainAxisAlignment: w.MainAxisAlignment.center,
                  spacing: theme.space.s2,
                  children: [
                    if (widget.refreshing) const Spinner(size: ControlSize.sm),
                    Text(
                      refreshLabel,
                      variant: TextVariant.footnote,
                      tone: TextTone.secondary,
                    ),
                  ],
                ),
              ),
            ),
          widget.child,
        ],
      ),
    );
  }
}
