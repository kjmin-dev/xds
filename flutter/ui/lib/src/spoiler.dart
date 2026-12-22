import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'labels.dart';
import 'theme.dart';

/// Clamps long text or content to a line limit with a Show more / Show less toggle button.
class Spoiler extends w.StatefulWidget {
  const Spoiler({
    super.key,
    required this.label,
    this.maxLines = 3,
    this.expanded,
    this.defaultExpanded = false,
    this.expandLabel,
    this.collapseLabel,
    this.onExpandedChanged,
    required this.child,
  });

  final String label;
  final int maxLines;
  final bool? expanded;
  final bool defaultExpanded;
  final String? expandLabel;
  final String? collapseLabel;
  final w.ValueChanged<bool>? onExpandedChanged;
  final w.Widget child;

  @override
  w.State<Spoiler> createState() => _SpoilerState();
}

class _SpoilerState extends w.State<Spoiler> {
  late bool _internalExpanded = widget.defaultExpanded;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final labels = Labels.of(context);
    final isExpanded = widget.expanded ?? _internalExpanded;
    final toggleLabel = isExpanded
        ? (widget.collapseLabel ?? labels.showLess)
        : (widget.expandLabel ?? labels.showMore);
    final maxHeight = (widget.maxLines < 1 ? 1 : widget.maxLines) * 24.0;

    return w.Semantics(
      container: true,
      label: widget.label,
      child: w.Column(
        mainAxisSize: w.MainAxisSize.min,
        crossAxisAlignment: w.CrossAxisAlignment.start,
        spacing: theme.space.s2,
        children: [
          if (isExpanded)
            widget.child
          else
            w.ClipRect(
              child: w.ConstrainedBox(
                constraints: w.BoxConstraints(maxHeight: maxHeight),
                child: widget.child,
              ),
            ),
          Button(
            label: toggleLabel,
            onPressed: () {
              final next = !isExpanded;
              if (widget.expanded == null) {
                setState(() => _internalExpanded = next);
              }
              widget.onExpandedChanged?.call(next);
            },
            variant: ButtonVariant.ghost,
            size: ControlSize.sm,
          ),
        ],
      ),
    );
  }
}
