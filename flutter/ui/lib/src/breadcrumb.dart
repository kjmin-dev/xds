import 'dart:ui' show SemanticsRole;

import 'package:flutter/widgets.dart' hide Icon;

import 'icon.dart';
import 'labels.dart';
import 'link.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// One place of a [Breadcrumb]'s trail. A Flutter [Link] has no address, so the app opens the
/// place in [onPressed]. The last place, the current one, is not a link, and its [onPressed] is
/// never called.
@immutable
class BreadcrumbItem {
  const BreadcrumbItem({required this.label, required this.onPressed});

  /// The current place, last in the trail, which has nothing to open.
  const BreadcrumbItem.current({required this.label}) : onPressed = _none;

  final String label;
  final VoidCallback onPressed;

  static void _none() {}
}

/// Where the current screen sits in the app: the places above it, each a [Link], then the
/// screen itself, which is not a link. A long trail wraps between places, never between a place
/// and the chevron after it.
class Breadcrumb extends StatelessWidget {
  const Breadcrumb({super.key, required this.items, this.label});

  /// The places from the top of the app down to the current one, which is the last.
  final List<BreadcrumbItem> items;

  /// Names the trail for assistive technology: `breadcrumb` from the closest [Labels] unless
  /// it is given.
  final String? label;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final type = theme.typography.detail;
    final last = items.length - 1;
    return Semantics(
      role: SemanticsRole.navigation,
      container: true,
      explicitChildNodes: true,
      label: label ?? Labels.of(context).breadcrumb,
      // The links take the type of the text around them.
      child: DefaultTextStyle.merge(
        style: type,
        child: Wrap(
          spacing: theme.space.s1,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            for (final (index, item) in items.indexed)
              if (index == last)
                Text(item.label, style: theme.text(type, c.breadcrumbCurrent))
              else
                Row(
                  mainAxisSize: MainAxisSize.min,
                  spacing: theme.space.s1,
                  children: [
                    Link(label: item.label, onPressed: item.onPressed),
                    Icon(
                      IconName.chevronRight,
                      size: IconSize.xs,
                      color: c.breadcrumbSeparator,
                      directional: true,
                    ),
                  ],
                ),
          ],
        ),
      ),
    );
  }
}
