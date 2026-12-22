import 'package:flutter/widgets.dart' as w;

import 'defaults.dart';
import 'theme.dart';

/// Axis orientation of a [Stack].
enum StackLayout { vertical, horizontal }

/// Token-backed spacing scale for [Stack].
enum StackGap { none, xs, sm, md, lg, xl }

/// Cross-axis alignment for [Stack].
enum StackAlign { start, center, end, stretch }

/// Main-axis justification for [Stack].
enum StackJustify { start, center, end, spaceBetween }

/// Token-spaced vertical or horizontal layout stack enforcing design-system gap,
/// alignment, justification, and wrapping.
class Stack extends w.StatelessWidget {
  const Stack({
    super.key,
    this.layout,
    this.gap = StackGap.md,
    this.align = StackAlign.stretch,
    this.justify = StackJustify.start,
    this.wrap = false,
    required this.child,
  });

  final StackLayout? layout;
  final StackGap gap;
  final StackAlign align;
  final StackJustify justify;
  final bool wrap;
  final List<w.Widget> child;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final resolvedLayout =
        layout ?? Defaults.of(context).stack.layout ?? StackLayout.vertical;
    final spacing = switch (gap) {
      StackGap.none => 0.0,
      StackGap.xs => theme.space.s1,
      StackGap.sm => theme.space.s2,
      StackGap.md => theme.space.s4,
      StackGap.lg => theme.space.s6,
      StackGap.xl => theme.space.s8,
    };

    if (wrap && resolvedLayout == StackLayout.horizontal) {
      return w.Wrap(
        spacing: spacing,
        runSpacing: spacing,
        alignment: switch (justify) {
          StackJustify.start => w.WrapAlignment.start,
          StackJustify.center => w.WrapAlignment.center,
          StackJustify.end => w.WrapAlignment.end,
          StackJustify.spaceBetween => w.WrapAlignment.spaceBetween,
        },
        crossAxisAlignment: switch (align) {
          StackAlign.start || StackAlign.stretch => w.WrapCrossAlignment.start,
          StackAlign.center => w.WrapCrossAlignment.center,
          StackAlign.end => w.WrapCrossAlignment.end,
        },
        children: child,
      );
    }

    return w.Flex(
      direction: resolvedLayout == StackLayout.vertical
          ? w.Axis.vertical
          : w.Axis.horizontal,
      mainAxisSize: w.MainAxisSize.min,
      spacing: justify == StackJustify.spaceBetween ? 0 : spacing,
      mainAxisAlignment: switch (justify) {
        StackJustify.start => w.MainAxisAlignment.start,
        StackJustify.center => w.MainAxisAlignment.center,
        StackJustify.end => w.MainAxisAlignment.end,
        StackJustify.spaceBetween => w.MainAxisAlignment.spaceBetween,
      },
      crossAxisAlignment: switch (align) {
        StackAlign.start => w.CrossAxisAlignment.start,
        StackAlign.center => w.CrossAxisAlignment.center,
        StackAlign.end => w.CrossAxisAlignment.end,
        StackAlign.stretch => w.CrossAxisAlignment.stretch,
      },
      children: child,
    );
  }
}
