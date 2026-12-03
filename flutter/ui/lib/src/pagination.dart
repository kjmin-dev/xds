import 'dart:ui' show FontFeature, SemanticsRole;

import 'package:flutter/widgets.dart' hide Icon;

import 'icon.dart';
import 'labels.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// The pages a [Pagination] shows between its steps: the first, the last, and the one shown,
/// with `null` for each gap that stands for the pages left out. Never more than five, so the
/// row keeps its width from page to page and fits a phone held upright with the steps beside
/// it. Near either end the three pages there are shown, so a gap never stands for a single page
/// beside the one shown. The same as the web's (`paginationEntries`).
@visibleForTesting
List<int?> paginationEntries(int value, int count) {
  final last = count < 0 ? 0 : count;
  if (last <= 5) return [for (var page = 1; page <= last; page++) page];
  final page = clampPage(value, last);
  if (page <= 3) return [1, 2, 3, null, last];
  if (page >= last - 2) return [1, null, last - 2, last - 1, last];
  return [1, null, page, null, last];
}

/// The page shown, kept between the first and the last: an app may give one past the end.
@visibleForTesting
int clampPage(int value, int count) => value.clamp(1, count < 1 ? 1 : count);

/// Moves through a list split into pages: a step back, the first and the last pages, the page
/// shown with an ellipsis for those left out, and a step on. The page shown is outlined as well
/// as tinted, so it does not depend on color, and is reported as selected. A step with no page
/// to go to is reported unavailable and ignores presses, but keeps the focus, so the keyboard is
/// not thrown out of the row at either end.
class Pagination extends StatelessWidget {
  const Pagination({
    super.key,
    required this.count,
    required this.value,
    required this.onChanged,
    this.label,
    this.previousLabel,
    this.nextLabel,
  });

  /// How many pages there are.
  final int count;

  /// The page shown, from 1.
  final int value;

  /// Called with the page to show.
  final ValueChanged<int> onChanged;

  /// Names the pagination for assistive technology: `pagination` from the closest [Labels]
  /// unless it is given.
  final String? label;

  /// Names the step back: `previousPage` from the closest [Labels] unless it is given.
  final String? previousLabel;

  /// Names the step on: `nextPage` from the closest [Labels] unless it is given.
  final String? nextLabel;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final labels = Labels.of(context);
    final page = clampPage(value, count);
    final last = count < 1 ? 1 : count;
    final size = theme.sizes.controlSm;
    return Semantics(
      role: SemanticsRole.navigation,
      container: true,
      explicitChildNodes: true,
      label: label ?? labels.pagination,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: theme.space.s1,
        children: [
          _Cell(
            name: previousLabel ?? labels.previousPage,
            target: page > 1 ? page - 1 : null,
            onChanged: onChanged,
            child: (color) => Icon(
              IconName.chevronLeft,
              size: IconSize.sm,
              color: color,
              directional: true,
            ),
          ),
          for (final entry in paginationEntries(page, count))
            if (entry == null)
              ExcludeSemantics(
                child: SizedBox(
                  width: size,
                  height: size,
                  child: Center(
                    child: Text(
                      '…',
                      style: theme.text(
                        theme.typography.label,
                        theme.colors.paginationGap,
                      ),
                    ),
                  ),
                ),
              )
            else
              _Cell(
                name: '$entry',
                target: entry == page ? null : entry,
                current: entry == page,
                onChanged: onChanged,
                child: (color) => Text(
                  '$entry',
                  style: theme
                      .text(theme.typography.label, color)
                      // Every number as wide as the others, so the row does not shift.
                      .copyWith(
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                ),
              ),
          _Cell(
            name: nextLabel ?? labels.nextPage,
            target: page < last ? page + 1 : null,
            onChanged: onChanged,
            child: (color) => Icon(
              IconName.chevronRight,
              size: IconSize.sm,
              color: color,
              directional: true,
            ),
          ),
        ],
      ),
    );
  }
}

/// A page or a step: a button at least as wide as it is tall. [target] is the page it shows,
/// and `null` for one that goes nowhere: the page shown, or a step at either end.
class _Cell extends StatelessWidget {
  const _Cell({
    required this.name,
    required this.target,
    required this.onChanged,
    required this.child,
    this.current = false,
  });

  final String name;
  final int? target;
  final bool current;
  final ValueChanged<int> onChanged;
  final Widget Function(Color color) child;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final corner = BorderRadius.circular(theme.radius.md);
    final step = !current && target == null;
    return Semantics(
      button: true,
      selected: current,
      enabled: !step,
      label: name,
      excludeSemantics: true,
      child: Pressable(
        // Always pressable, so a step that goes nowhere keeps the focus; it only does nothing.
        onPressed: () {
          if (target case final target?) onChanged(target);
        },
        radius: corner,
        // As small as a small control, so the row of seven fits a phone held upright.
        minTarget: false,
        builder: (pressed, hovered) => Container(
          constraints: BoxConstraints(
            minWidth: theme.sizes.controlSm,
            minHeight: theme.sizes.controlSm,
          ),
          padding: EdgeInsets.symmetric(horizontal: theme.space.s2),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: current
                ? c.paginationBackgroundCurrent
                : step
                ? null
                : pressed
                ? c.paginationBackgroundPressed
                : hovered
                ? c.paginationBackgroundHover
                : null,
            borderRadius: corner,
            // Present on every cell, and transparent until it is the page shown, so the
            // outline never changes its size.
            border: Border.all(
              color: current
                  ? c.paginationBorderCurrent
                  : const Color(0x00000000),
              width: theme.border.widthThin,
            ),
          ),
          child: child(
            current
                ? c.paginationTextCurrent
                : step
                ? c.paginationTextDisabled
                : c.paginationText,
          ),
        ),
      ),
    );
  }
}
