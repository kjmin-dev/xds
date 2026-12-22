import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart' as w;

import 'defaults.dart';
import 'haptics.dart';
import 'icon.dart';
import 'pressable.dart';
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
/// for primary touch workflows. The actions come after the button for the keyboard, and Escape
/// closes them.
class Fab extends w.StatefulWidget {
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
  w.State<Fab> createState() => _FabState();
}

class _FabState extends w.State<Fab> {
  final _button = w.FocusNode(debugLabel: 'Fab');
  final _actions = w.FocusNode(canRequestFocus: false, skipTraversal: true);

  @override
  void dispose() {
    _button.dispose();
    _actions.dispose();
    super.dispose();
  }

  void _press() {
    triggerAcmeHaptic(AcmeHaptic.impactLight);
    if (widget.actions.isNotEmpty && widget.onOpenChanged != null) {
      widget.onOpenChanged!(!widget.open);
    } else {
      widget.onPressed?.call();
    }
  }

  void _act(FabAction action) {
    triggerAcmeHaptic(AcmeHaptic.selection);
    widget.onAction?.call(action.id);
    _close();
  }

  void _close() {
    // The action that has the focus goes away with the others.
    if (_actions.hasFocus) _button.requestFocus();
    widget.onOpenChanged?.call(false);
  }

  @override
  w.Widget build(w.BuildContext context) {
    final Fab(:icon, :label, :size, :tone, :actions, :open) = widget;
    final theme = AcmeTheme.of(context);
    final round = w.BorderRadius.circular(theme.radius.full);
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

    final content = w.Column(
      mainAxisSize: w.MainAxisSize.min,
      crossAxisAlignment: w.CrossAxisAlignment.end,
      spacing: theme.space.s2,
      children: [
        if (open && actions.isNotEmpty)
          w.FocusTraversalOrder(
            order: const w.NumericFocusOrder(1),
            child: w.Focus(
              focusNode: _actions,
              child: w.Column(
                mainAxisSize: w.MainAxisSize.min,
                crossAxisAlignment: w.CrossAxisAlignment.end,
                spacing: theme.space.s2,
                children: [
                  for (final action in actions)
                    w.Semantics(
                      container: true,
                      button: true,
                      label: action.label,
                      excludeSemantics: true,
                      onTap: () => _act(action),
                      child: Pressable(
                        onPressed: () => _act(action),
                        radius: round,
                        alignment: w.AlignmentDirectional.centerEnd,
                        builder: (_, _) => w.Container(
                          padding: w.EdgeInsets.symmetric(
                            horizontal: theme.space.s3,
                            vertical: theme.space.s2,
                          ),
                          decoration: w.BoxDecoration(
                            color: colors.fabNeutralBackground,
                            borderRadius: w.BorderRadius.circular(
                              theme.radius.full,
                            ),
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
                ],
              ),
            ),
          ),
        w.FocusTraversalOrder(
          order: const w.NumericFocusOrder(0),
          child: w.Semantics(
            container: true,
            button: true,
            label: label,
            expanded: actions.isEmpty ? null : open,
            excludeSemantics: true,
            onTap: _press,
            child: Pressable(
              onPressed: _press,
              focusNode: _button,
              radius: round,
              minTarget: false,
              builder: (_, _) => w.Container(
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
        ),
      ],
    );
    return w.FocusTraversalGroup(
      policy: w.OrderedTraversalPolicy(),
      child: w.CallbackShortcuts(
        bindings: {
          if (open && actions.isNotEmpty)
            const w.SingleActivator(LogicalKeyboardKey.escape): _close,
        },
        child: content,
      ),
    );
  }
}
