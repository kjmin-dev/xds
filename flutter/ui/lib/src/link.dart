import 'package:flutter/widgets.dart' hide Icon;

import 'icon.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Text that takes the person somewhere: another view of the app, a page or a site. It is set
/// in the type of the text around it and underlined, so it does not depend on color alone. It
/// stands on its own as a widget, or sits in a sentence of a [Text.rich] through [span].
///
/// It has no address: Flutter cannot open one without a plugin, so the app opens it in
/// [onPressed].
class Link extends StatelessWidget {
  const Link({
    super.key,
    required this.label,
    required this.onPressed,
    this.external = false,
    this.disabled = false,
  });

  final String label;
  final VoidCallback? onPressed;

  /// Whether it opens outside the app, which the external-link icon after the text tells.
  final bool external;
  final bool disabled;

  /// This link as a part of a [Text.rich] paragraph, on the paragraph's baseline. It keeps its
  /// words on one line, since the paragraph lays it out as a single box.
  WidgetSpan get span => WidgetSpan(
    alignment: PlaceholderAlignment.baseline,
    baseline: TextBaseline.alphabetic,
    // The paragraph scales the boxes in it with its text, so the link's own text must not
    // scale a second time.
    child: MediaQuery.withNoTextScaling(child: this),
  );

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final inactive = disabled || onPressed == null;
    // AcmeTheme sets the body role around everything it holds, and a paragraph or an app may
    // set another; the link takes whichever is in effect.
    final around = theme.typography.body.merge(
      DefaultTextStyle.of(context).style,
    );
    final sizes = theme.sizes;
    final fontSize = around.fontSize ?? theme.typography.body.fontSize!;
    // The largest icon that is no taller than the letters it follows.
    final iconSize = fontSize >= sizes.iconMd
        ? IconSize.md
        : fontSize >= sizes.iconSm
        ? IconSize.sm
        : IconSize.xs;
    return Semantics(
      link: true,
      enabled: !inactive,
      label: label,
      child: Pressable(
        onPressed: inactive ? null : onPressed,
        // It keeps the height of its text, so a sentence it sits in keeps its line height; WCAG
        // exempts a target in a sentence from the minimum size.
        minTarget: false,
        radius: BorderRadius.circular(theme.radius.sm),
        builder: (pressed, hovered) {
          final color = inactive
              ? c.linkDisabledText
              : pressed
              ? c.linkTextPressed
              : hovered
              ? c.linkTextHover
              : c.linkText;
          final type = around.copyWith(color: color);
          return ExcludeSemantics(
            child: Text.rich(
              TextSpan(
                style: type,
                children: [
                  TextSpan(
                    text: label,
                    style: type.copyWith(
                      decoration: TextDecoration.underline,
                      decorationColor: color,
                    ),
                  ),
                  // A span of the same paragraph, so the icon stays with the last word when
                  // the label wraps, and outside the underlined one, which the web draws under
                  // the text alone.
                  if (external)
                    WidgetSpan(
                      alignment: PlaceholderAlignment.middle,
                      child: Padding(
                        padding: EdgeInsetsDirectional.only(
                          start: theme.space.s1,
                        ),
                        child: Icon(
                          IconName.externalLink,
                          size: iconSize,
                          color: color,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
