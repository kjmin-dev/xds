import 'package:flutter/widgets.dart' as w;

import 'defaults.dart';
import 'theme.dart';

enum TextVariant {
  display,
  title,
  heading,
  body,
  bodyStrong,
  label,
  detail,
  footnote,
}

enum TextTone { primary, secondary, accent, danger, success, warning, inherit }

class Text extends w.StatelessWidget {
  const Text(
    this.text, {
    super.key,
    this.variant,
    this.tone,
    this.heading = false,
    this.level,
    this.maxLines,
    this.align,
  });
  final String text;

  /// Without one, it is the closest [Defaults]' or `body`.
  final TextVariant? variant;

  /// Without one, it is the closest [Defaults]' or `inherit`: the color of the text around it.
  final TextTone? tone;
  final bool heading;
  final int? level, maxLines;
  final w.TextAlign? align;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final defaults = Defaults.of(context).text;
    final variant = this.variant ?? defaults.variant ?? TextVariant.body;
    final tone = this.tone ?? defaults.tone ?? TextTone.inherit;
    final role = switch (variant) {
      TextVariant.display => theme.typography.display,
      TextVariant.title => theme.typography.title,
      TextVariant.heading => theme.typography.heading,
      TextVariant.body => theme.typography.body,
      TextVariant.bodyStrong => theme.typography.bodyStrong,
      TextVariant.label => theme.typography.label,
      TextVariant.detail => theme.typography.detail,
      TextVariant.footnote => theme.typography.footnote,
    };
    final color = switch (tone) {
      TextTone.primary => c.textPrimary,
      TextTone.secondary => c.textSecondary,
      TextTone.accent => c.textAccent,
      TextTone.danger => c.statusDanger,
      TextTone.success => c.statusSuccess,
      TextTone.warning => c.statusWarning,
      TextTone.inherit =>
        w.DefaultTextStyle.of(context).style.color ?? c.textPrimary,
    };
    final child = w.Text(
      text,
      style: theme.text(role, color),
      textAlign: align,
      maxLines: maxLines,
      overflow: maxLines == null ? null : w.TextOverflow.ellipsis,
    );
    return heading || level != null
        ? w.Semantics(header: true, headingLevel: level, child: child)
        : child;
  }
}
