import 'package:flutter/widgets.dart' as w;

import 'defaults.dart';
import 'haptics.dart';
import 'icon.dart';
import 'text.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Size of a [Fab].
enum FabSize { md, lg }

/// Visual tone of a [Fab].
enum FabTone { accent, neutral }

/// A secondary action item in a [Fab] SpeedDial menu.
@w.immutable
final class FabAction {
  const FabAction({required this.id, required this.label, required this.icon});

  final String id;
  final String label;
  final IconName icon;
}

/// Floating action button with optional SpeedDial expandable secondary actions
/// for primary touch workflows.
class Fab extends w.StatelessWidget {
  const Fab({
    super.key,
    required this.icon,
    required this.label,
    this.size,
    this.tone,
    this.actions = const [],
    this.open = false,
    this.onPressed,
    this.onOpenChanged,
    this.onAction,
  });

  final IconName icon;
  final String label;
  final FabSize? size;
  final FabTone? tone;
  final List<FabAction> actions;
  final bool open;
  final w.VoidCallback? onPressed;
  final w.ValueChanged<bool>? onOpenChanged;
  final w.ValueChanged<String>? onAction;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final defaults = Defaults.of(context).fab;
    final resolvedSize = size ?? defaults.size ?? FabSize.md;
    final resolvedTone = tone ?? defaults.tone ?? FabTone.accent;
    final colors = theme.colors;

    final bg = resolvedTone == FabTone.accent
        ? colors.fabBackground
        : colors.fabNeutralBackground;
    final fg = resolvedTone == FabTone.accent
        ? colors.fabText
        : colors.fabNeutralText;
    final diameter = resolvedSize == FabSize.lg ? 64.0 : 56.0;
    final iconSize = resolvedSize == FabSize.lg ? IconSize.lg : IconSize.md;

    return w.Column(
      mainAxisSize: w.MainAxisSize.min,
      crossAxisAlignment: w.CrossAxisAlignment.end,
      spacing: theme.space.s2,
      children: [
        if (open && actions.isNotEmpty)
          for (final action in actions)
            w.Semantics(
              button: true,
              label: action.label,
              child: w.GestureDetector(
                onTap: () {
                  triggerAcmeHaptic(AcmeHaptic.selection);
                  onAction?.call(action.id);
                  onOpenChanged?.call(false);
                },
                child: w.Container(
                  padding: w.EdgeInsets.symmetric(
                    horizontal: theme.space.s3,
                    vertical: theme.space.s2,
                  ),
                  decoration: w.BoxDecoration(
                    color: colors.fabNeutralBackground,
                    borderRadius: w.BorderRadius.circular(theme.radius.full),
                    boxShadow: [theme.shadow.subtle.toBoxShadow()],
                  ),
                  child: w.Row(
                    mainAxisSize: w.MainAxisSize.min,
                    spacing: theme.space.s2,
                    children: [
                      Icon(
                        action.icon,
                        size: IconSize.sm,
                        color: colors.fabNeutralText,
                      ),
                      Text(
                        action.label,
                        variant: TextVariant.label,
                        tone: TextTone.primary,
                      ),
                    ],
                  ),
                ),
              ),
            ),
        w.Semantics(
          button: true,
          label: label,
          child: w.GestureDetector(
            onTap: () {
              triggerAcmeHaptic(AcmeHaptic.impactLight);
              if (actions.isNotEmpty && onOpenChanged != null) {
                onOpenChanged!(!open);
              } else {
                onPressed?.call();
              }
            },
            child: w.Container(
              width: diameter,
              height: diameter,
              decoration: w.BoxDecoration(
                color: bg,
                shape: w.BoxShape.circle,
                boxShadow: [theme.shadow.raised.toBoxShadow()],
              ),
              alignment: w.Alignment.center,
              child: Icon(
                open && actions.isNotEmpty ? IconName.x : icon,
                size: iconSize,
                color: fg,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
