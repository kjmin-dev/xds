import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'defaults.dart';
import 'icon.dart';
import 'labels.dart';
import 'text.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

enum BadgeTone { neutral, accent, success, warning, danger, overlay }

class Badge extends w.StatelessWidget {
  const Badge({
    super.key,
    required this.label,
    this.tone,
    this.dot = false,
    this.icon,
  });
  final String label;

  /// Without one, it is the closest [Defaults]' or `neutral`.
  final BadgeTone? tone;
  final bool dot;
  final IconName? icon;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final (bg, fg) = switch (tone ??
        Defaults.of(context).badge.tone ??
        BadgeTone.neutral) {
      BadgeTone.neutral => (c.badgeNeutralBackground, c.badgeNeutralText),
      BadgeTone.accent => (c.badgeAccentBackground, c.badgeAccentText),
      BadgeTone.success => (c.badgeSuccessBackground, c.badgeSuccessText),
      BadgeTone.warning => (c.badgeWarningBackground, c.badgeWarningText),
      BadgeTone.danger => (c.badgeDangerBackground, c.badgeDangerText),
      BadgeTone.overlay => (c.badgeOverlayBackground, c.badgeOverlayText),
    };
    return w.Container(
      constraints: w.BoxConstraints(minHeight: theme.sizes.badge),
      padding: w.EdgeInsets.symmetric(horizontal: theme.space.s2),
      decoration: w.BoxDecoration(
        color: bg,
        borderRadius: w.BorderRadius.circular(theme.radius.full),
      ),
      child: w.Row(
        mainAxisSize: w.MainAxisSize.min,
        spacing: theme.space.s1,
        children: [
          if (dot)
            w.Container(
              width: theme.space.s1_5,
              height: theme.space.s1_5,
              decoration: w.BoxDecoration(color: fg, shape: w.BoxShape.circle),
            ),
          if (icon case final name?) Icon(name, size: IconSize.xs, color: fg),
          w.Flexible(
            child: w.Text(
              label,
              maxLines: 1,
              overflow: w.TextOverflow.ellipsis,
              style: theme.text(theme.typography.footnote, fg),
            ),
          ),
        ],
      ),
    );
  }
}

class CountBadge extends w.StatelessWidget {
  const CountBadge({
    super.key,
    required this.count,
    this.max = 99,
    this.label,
    this.child,
  }) : assert(max >= 0);
  final int count, max;
  final String? label;
  final w.Widget? child;
  @override
  w.Widget build(w.BuildContext context) {
    if (count <= 0) return child ?? const w.SizedBox.shrink();
    final theme = AcmeTheme.of(context), c = theme.colors;
    final value = count > max ? '$max+' : '$count';
    final badge = w.Semantics(
      label: label ?? value,
      excludeSemantics: true,
      child: w.Container(
        constraints: w.BoxConstraints(
          minHeight: theme.sizes.countBadge,
          minWidth: theme.sizes.countBadge,
        ),
        padding: w.EdgeInsets.symmetric(horizontal: theme.space.s1),
        decoration: w.BoxDecoration(
          color: c.badgeCountBackground,
          borderRadius: w.BorderRadius.circular(theme.radius.full),
        ),
        child: w.Text(
          value,
          textAlign: w.TextAlign.center,
          style: theme.text(theme.typography.footnote, c.badgeCountText),
        ),
      ),
    );
    if (child == null) return badge;
    return w.Stack(
      clipBehavior: w.Clip.none,
      children: [
        child!,
        w.PositionedDirectional(
          top: -theme.space.s1,
          end: -theme.space.s1,
          child: badge,
        ),
      ],
    );
  }
}

enum BannerTone { info, success, warning, danger }

class Banner extends w.StatelessWidget {
  const Banner({
    super.key,
    required this.message,
    this.tone,
    this.title,
    this.action,
    this.onDismiss,
    this.dismissLabel,
  });
  final String message;

  /// Names the close button for a screen reader: the `dismiss` of the closest [Labels] unless set.
  final String? dismissLabel;
  final String? title;

  /// Without one, it is the closest [Defaults]' or `info`.
  final BannerTone? tone;
  final w.Widget? action;
  final w.VoidCallback? onDismiss;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final resolvedTone =
        tone ?? Defaults.of(context).banner.tone ?? BannerTone.info;
    final (bg, fg, mark) = switch (resolvedTone) {
      BannerTone.info => (c.bannerInfoBackground, c.bannerInfoAccent, 'i'),
      BannerTone.success => (
        c.bannerSuccessBackground,
        c.bannerSuccessAccent,
        '✓',
      ),
      BannerTone.warning => (
        c.bannerWarningBackground,
        c.bannerWarningAccent,
        '!',
      ),
      BannerTone.danger => (
        c.bannerDangerBackground,
        c.bannerDangerAccent,
        '×',
      ),
    };
    return w.Semantics(
      container: true,
      liveRegion:
          resolvedTone == BannerTone.warning ||
          resolvedTone == BannerTone.danger,
      child: w.Container(
        decoration: w.BoxDecoration(
          color: bg,
          borderRadius: w.BorderRadius.circular(theme.radius.md),
        ),
        padding: w.EdgeInsets.all(theme.space.s3),
        child: w.Row(
          crossAxisAlignment: w.CrossAxisAlignment.start,
          spacing: theme.space.s2,
          children: [
            w.ExcludeSemantics(
              child: w.Container(
                width: theme.sizes.iconMd,
                height: theme.sizes.iconMd,
                alignment: w.Alignment.center,
                decoration: w.BoxDecoration(
                  shape: w.BoxShape.circle,
                  color: fg,
                ),
                child: w.Text(
                  mark,
                  maxLines: 1,
                  textScaler: w.TextScaler.noScaling,
                  style: theme.text(theme.typography.footnote, bg),
                ),
              ),
            ),
            w.Expanded(
              child: w.DefaultTextStyle.merge(
                style: w.TextStyle(color: c.bannerText),
                child: w.Column(
                  crossAxisAlignment: w.CrossAxisAlignment.start,
                  spacing: theme.space.s1,
                  children: [
                    if (title case final title?)
                      Text(
                        title,
                        variant: TextVariant.label,
                        tone: TextTone.inherit,
                      ),
                    Text(
                      message,
                      variant: TextVariant.detail,
                      tone: TextTone.inherit,
                    ),
                    ?action,
                  ],
                ),
              ),
            ),
            if (onDismiss != null)
              IconButton(
                icon: IconName.x,
                label: dismissLabel ?? Labels.of(context).dismiss,
                onPressed: onDismiss,
                variant: ButtonVariant.ghost,
                size: ControlSize.sm,
              ),
          ],
        ),
      ),
    );
  }
}
