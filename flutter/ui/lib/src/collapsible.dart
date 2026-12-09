import 'package:flutter/widgets.dart' hide Icon;

import 'icon.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// A single expandable/collapsible disclosure panel.
class Collapsible extends StatefulWidget {
  const Collapsible({
    super.key,
    required this.title,
    this.open,
    this.defaultOpen = false,
    this.disabled = false,
    this.onOpenChanged,
    this.child,
  });

  final String title;
  final bool? open;
  final bool defaultOpen;
  final bool disabled;
  final ValueChanged<bool>? onOpenChanged;
  final Widget? child;

  @override
  State<Collapsible> createState() => _CollapsibleState();
}

class _CollapsibleState extends State<Collapsible> {
  late bool _uncontrolledOpen = widget.defaultOpen;

  bool get _isOpen => widget.open ?? _uncontrolledOpen;

  void _toggle() {
    if (widget.disabled) return;
    final next = !_isOpen;
    if (widget.open == null) {
      setState(() => _uncontrolledOpen = next);
    }
    widget.onOpenChanged?.call(next);
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final corner = BorderRadius.circular(theme.radius.md);

    return Container(
      decoration: BoxDecoration(
        color: c.backgroundSurface,
        borderRadius: corner,
        border: Border.all(
          color: c.accordionBorder,
          width: theme.border.widthThin,
        ),
      ),
      child: ClipRRect(
        borderRadius: corner,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Semantics(
              button: true,
              enabled: !widget.disabled,
              expanded: _isOpen,
              label: widget.title,
              child: Pressable(
                onPressed: widget.disabled ? null : _toggle,
                builder: (pressed, hovered) => Opacity(
                  opacity: widget.disabled ? 0.5 : 1,
                  child: Container(
                    padding: EdgeInsets.symmetric(
                      horizontal: theme.space.s3,
                      vertical: theme.space.s3,
                    ),
                    color: pressed || hovered ? c.backgroundBase : null,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            widget.title,
                            style: theme.text(
                              theme.typography.bodyStrong,
                              c.textPrimary,
                            ),
                          ),
                        ),
                        Icon(
                          _isOpen ? IconName.chevronUp : IconName.chevronDown,
                          size: IconSize.sm,
                          color: c.accordionIcon,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            if (_isOpen && widget.child != null) ...[
              Container(
                height: theme.border.widthThin,
                color: c.accordionBorder,
              ),
              Padding(
                padding: EdgeInsets.all(theme.space.s3),
                child: widget.child,
              ),
            ],
          ],
        ),
      ),
    );
  }
}
