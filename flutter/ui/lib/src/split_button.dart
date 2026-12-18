import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart' show ControlSize;
import 'defaults.dart';
import 'icon.dart';
import 'labels.dart';
import 'menus.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

enum SplitButtonVariant { primary, secondary }

@immutable
final class SplitButtonItem {
  const SplitButtonItem({
    required this.id,
    required this.label,
    this.disabled = false,
    this.danger = false,
  });

  final String id;
  final String label;
  final bool disabled;
  final bool danger;
}

/// Pairs a primary action button with an attached dropdown menu of secondary actions.
class SplitButton extends StatelessWidget {
  const SplitButton({
    super.key,
    required this.label,
    required this.items,
    this.variant,
    this.size,
    this.disabled = false,
    this.menuLabel,
    this.onPressed,
    this.onSelect,
  });

  final String label;
  final List<SplitButtonItem> items;

  /// Without one, it is the closest [Defaults]' or `secondary`.
  final SplitButtonVariant? variant;

  /// Without one, it is the closest [Defaults]' or `md`.
  final ControlSize? size;
  final bool disabled;
  final String? menuLabel;
  final VoidCallback? onPressed;
  final ValueChanged<String>? onSelect;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final defaults = Defaults.of(context).splitButton;
    final resolvedVariant =
        variant ?? defaults.variant ?? SplitButtonVariant.secondary;
    final resolvedSize = size ?? defaults.size ?? ControlSize.md;
    final triggerLabel = menuLabel ?? Labels.of(context).moreActions;
    final primary = resolvedVariant == SplitButtonVariant.primary;

    final height = switch (resolvedSize) {
      ControlSize.sm => theme.sizes.controlSm,
      ControlSize.md => theme.sizes.controlMd,
      ControlSize.lg => theme.sizes.controlLg,
    };
    final padding = switch (resolvedSize) {
      ControlSize.sm => theme.space.s3,
      ControlSize.md => theme.space.s4,
      ControlSize.lg => theme.space.s6,
    };
    final radius = Radius.circular(theme.sizes.buttonRadius);
    final startRadius = BorderRadiusDirectional.only(
      topStart: radius,
      bottomStart: radius,
    );
    final endRadius = BorderRadiusDirectional.only(
      topEnd: radius,
      bottomEnd: radius,
    );
    final iconSize = resolvedSize == ControlSize.lg ? IconSize.md : IconSize.sm;
    final textRole = resolvedSize == ControlSize.lg
        ? theme.typography.bodyStrong
        : theme.typography.label;

    Color fillFor(bool pressed, bool hovered, bool inactive) {
      if (inactive) return c.buttonDisabledBackground;
      if (primary) {
        return pressed
            ? c.buttonPrimaryBackgroundPressed
            : hovered
            ? c.buttonPrimaryBackgroundHover
            : c.buttonPrimaryBackground;
      }
      return pressed
          ? c.buttonSecondaryBackgroundPressed
          : hovered
          ? c.buttonSecondaryBackgroundHover
          : c.buttonSecondaryBackground;
    }

    Color fgFor(bool inactive) {
      if (inactive) return c.buttonDisabledText;
      return primary ? c.buttonPrimaryText : c.buttonSecondaryText;
    }

    final borderColor = disabled
        ? null
        : (primary ? null : c.buttonSecondaryBorder);
    final dividerColor = disabled
        ? c.borderDefault
        : primary
        ? c.buttonPrimaryText.withValues(alpha: c.buttonPrimaryText.a * 0.25)
        : c.buttonSecondaryBorder;

    final actionInactive = disabled || onPressed == null;
    final menuInactive = disabled || items.isEmpty;
    final menuItems = [
      for (final item in items)
        MenuItem(
          label: item.label,
          disabled: disabled || item.disabled,
          danger: item.danger,
          onSelected: () => onSelect?.call(item.id),
        ),
    ];

    final shadow = disabled ? null : [theme.shadow.subtle.toBoxShadow()];

    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(theme.sizes.buttonRadius),
        boxShadow: shadow,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Semantics(
            button: true,
            enabled: !actionInactive,
            label: label,
            child: Pressable(
              onPressed: actionInactive ? null : onPressed,
              radius: BorderRadius.circular(theme.sizes.buttonRadius),
              alignment: AlignmentDirectional.centerStart,
              builder: (pressed, hovered) {
                final fill = fillFor(pressed, hovered, actionInactive);
                final fg = fgFor(actionInactive);
                return Container(
                  constraints: BoxConstraints(
                    minHeight: height,
                    minWidth: height,
                  ),
                  padding: EdgeInsets.symmetric(horizontal: padding),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: fill,
                    borderRadius: startRadius,
                    border: borderColor == null
                        ? null
                        : BorderDirectional(
                            top: BorderSide(
                              color: borderColor,
                              width: theme.border.widthThin,
                            ),
                            bottom: BorderSide(
                              color: borderColor,
                              width: theme.border.widthThin,
                            ),
                            start: BorderSide(
                              color: borderColor,
                              width: theme.border.widthThin,
                            ),
                          ),
                  ),
                  child: ExcludeSemantics(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.text(textRole, fg),
                    ),
                  ),
                );
              },
            ),
          ),
          SizedBox(
            width: theme.border.widthThin,
            height: height,
            child: ColoredBox(color: dividerColor),
          ),
          Menu(
            label: triggerLabel,
            align: MenuAlign.end,
            items: menuItems,
            trigger: (show) => Semantics(
              button: true,
              enabled: !menuInactive,
              label: triggerLabel,
              child: Pressable(
                onPressed: menuInactive ? null : show,
                radius: BorderRadius.circular(theme.sizes.buttonRadius),
                alignment: AlignmentDirectional.center,
                builder: (pressed, hovered) {
                  final fill = fillFor(pressed, hovered, menuInactive);
                  final fg = fgFor(menuInactive);
                  return Container(
                    width: height,
                    height: height,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: fill,
                      borderRadius: endRadius,
                      border: borderColor == null
                          ? null
                          : BorderDirectional(
                              top: BorderSide(
                                color: borderColor,
                                width: theme.border.widthThin,
                              ),
                              bottom: BorderSide(
                                color: borderColor,
                                width: theme.border.widthThin,
                              ),
                              end: BorderSide(
                                color: borderColor,
                                width: theme.border.widthThin,
                              ),
                            ),
                    ),
                    child: ExcludeSemantics(
                      child: Icon(
                        IconName.chevronDown,
                        size: iconSize,
                        color: fg,
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}
