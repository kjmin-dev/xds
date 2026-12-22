import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'haptics.dart';
import 'icon.dart';
import 'labels.dart';
import 'text.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// One item in a [SortableList].
@w.immutable
final class SortableListItem {
  const SortableListItem({
    required this.id,
    required this.label,
    this.description,
  });

  final String id;
  final String label;
  final String? description;
}

/// Reorderable list providing accessible move-up/move-down controls and
/// reordering callbacks.
class SortableList extends w.StatelessWidget {
  const SortableList({
    super.key,
    required this.label,
    required this.items,
    this.disabled = false,
    this.moveUpLabel,
    this.moveDownLabel,
    this.onReorder,
  });

  final String label;
  final List<SortableListItem> items;
  final bool disabled;
  final String? moveUpLabel;
  final String? moveDownLabel;
  final w.ValueChanged<List<String>>? onReorder;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final labels = Labels.of(context);
    final colors = theme.colors;
    final upText = moveUpLabel ?? labels.moveUp;
    final downText = moveDownLabel ?? labels.moveDown;

    return w.Semantics(
      container: true,
      label: label,
      child: w.Opacity(
        opacity: disabled ? 0.5 : 1.0,
        child: w.Column(
          mainAxisSize: w.MainAxisSize.min,
          crossAxisAlignment: w.CrossAxisAlignment.stretch,
          spacing: theme.space.s2,
          children: [
            for (var index = 0; index < items.length; index++)
              w.Container(
                padding: w.EdgeInsets.symmetric(
                  horizontal: theme.space.s3,
                  vertical: theme.space.s2,
                ),
                decoration: w.BoxDecoration(
                  color: colors.backgroundSurface,
                  borderRadius: w.BorderRadius.circular(theme.radius.md),
                  border: w.Border.all(
                    color: colors.borderDefault,
                    width: theme.border.widthThin,
                  ),
                ),
                child: w.Row(
                  spacing: theme.space.s2,
                  children: [
                    Icon(
                      IconName.gripVertical,
                      size: IconSize.sm,
                      color: colors.textSecondary,
                    ),
                    w.Expanded(
                      child: w.Column(
                        mainAxisSize: w.MainAxisSize.min,
                        crossAxisAlignment: w.CrossAxisAlignment.start,
                        children: [
                          Text(
                            items[index].label,
                            variant: TextVariant.body,
                            tone: TextTone.primary,
                          ),
                          if (items[index].description != null)
                            Text(
                              items[index].description!,
                              variant: TextVariant.footnote,
                              tone: TextTone.secondary,
                            ),
                        ],
                      ),
                    ),
                    IconButton(
                      icon: IconName.chevronUp,
                      label: upText,
                      disabled: disabled || index == 0,
                      onPressed: (!disabled && index > 0)
                          ? () {
                              triggerAcmeHaptic(AcmeHaptic.selection);
                              final next = [for (final it in items) it.id];
                              final moved = next.removeAt(index);
                              next.insert(index - 1, moved);
                              onReorder?.call(next);
                            }
                          : null,
                      variant: ButtonVariant.ghost,
                      size: ControlSize.sm,
                    ),
                    IconButton(
                      icon: IconName.chevronDown,
                      label: downText,
                      disabled: disabled || index == items.length - 1,
                      onPressed: (!disabled && index < items.length - 1)
                          ? () {
                              triggerAcmeHaptic(AcmeHaptic.selection);
                              final next = [for (final it in items) it.id];
                              final moved = next.removeAt(index);
                              next.insert(index + 1, moved);
                              onReorder?.call(next);
                            }
                          : null,
                      variant: ButtonVariant.ghost,
                      size: ControlSize.sm,
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
