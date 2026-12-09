import 'package:flutter/widgets.dart' as w;

import 'badges.dart';
import 'button.dart'
    show
        ButtonBorderWidthRef,
        ButtonColorRef,
        ButtonRadiusRef,
        ButtonShadowRef,
        resolveVariantBorderWidth,
        resolveVariantColor;
import 'defaults.dart';
import 'icon.dart';
import 'pressable.dart';
import 'text.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';
import 'tokens/types.dart' show ShadowToken;

/// Either a built-in [CardVariant] or a project-defined [CustomCardVariant] exported by
/// `xds export-variants --format flutter`.
sealed class CardVariantStyle {
  const CardVariantStyle();
}

/// Built-in visual surface variants of [Card].
enum CardVariant implements CardVariantStyle { standard }

@w.immutable
final class CardStateSpec {
  const CardStateSpec({
    required this.background,
    this.borderColor = const ButtonColorRef.none(),
    this.shadow = ButtonShadowRef.none,
  });
  final ButtonColorRef background;
  final ButtonColorRef borderColor;
  final ButtonShadowRef shadow;
}

@w.immutable
final class CardAppearanceSpec {
  const CardAppearanceSpec({
    required this.background,
    this.borderColor = const ButtonColorRef.none(),
    this.borderWidth = ButtonBorderWidthRef.none,
    this.shadow = ButtonShadowRef.none,
    this.radius = ButtonRadiusRef.inherit,
    required this.hover,
    required this.pressed,
    required this.selected,
  });
  final ButtonColorRef background;
  final ButtonColorRef borderColor;
  final ButtonBorderWidthRef borderWidth;
  final ButtonShadowRef shadow;
  final ButtonRadiusRef radius;
  final CardStateSpec hover;
  final CardStateSpec pressed;
  final CardStateSpec selected;
}

/// A validated, project-defined visual variant for [Card].
@w.immutable
final class CustomCardVariant extends CardVariantStyle {
  const CustomCardVariant({
    required this.name,
    required this.base,
    this.description,
    required this.appearance,
  });
  final String name;
  final CardVariant base;
  final String? description;
  final CardAppearanceSpec appearance;
}

ShadowToken? _resolveCardShadow(ButtonShadowRef ref, AcmeThemeData theme) =>
    switch (ref) {
      ButtonShadowRef.none => null,
      ButtonShadowRef.subtle => theme.shadow.subtle,
      ButtonShadowRef.raised => theme.shadow.raised,
      ButtonShadowRef.overlay => theme.shadow.overlay,
    };

double _resolveCardRadius(ButtonRadiusRef ref, AcmeThemeData theme) =>
    switch (ref) {
      ButtonRadiusRef.inherit => theme.radius.lg,
      ButtonRadiusRef.sm => theme.radius.sm,
      ButtonRadiusRef.md => theme.radius.md,
      ButtonRadiusRef.lg => theme.radius.lg,
      ButtonRadiusRef.xl => theme.radius.xl,
      ButtonRadiusRef.full => theme.radius.full,
    };

class Card extends w.StatelessWidget {
  const Card({
    super.key,
    this.variant,
    this.title,
    this.description,
    this.actions,
    this.media,
    this.child,
    this.onPressed,
    this.flush = false,
    this.selected = false,
  }) : assert(onPressed == null || actions == null);
  final CardVariantStyle? variant;
  final String? title, description;
  final w.Widget? actions, media, child;
  final w.VoidCallback? onPressed;
  final bool flush, selected;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final effectiveVariant =
        variant ?? Defaults.of(context).card.variant ?? CardVariant.standard;
    final custom = effectiveVariant is CustomCardVariant
        ? effectiveVariant.appearance
        : null;
    final radiusValue = custom != null
        ? _resolveCardRadius(custom.radius, theme)
        : theme.radius.lg;
    final corner = w.BorderRadius.circular(radiusValue);
    w.Widget buildCard(bool pressed, bool hovered) {
      final fill = custom != null
          ? (pressed
                ? resolveVariantColor(custom.pressed.background, theme)
                : hovered
                ? resolveVariantColor(custom.hover.background, theme)
                : selected
                ? resolveVariantColor(custom.selected.background, theme)
                : resolveVariantColor(custom.background, theme))
          : (pressed
                ? c.cardBackgroundPressed
                : hovered
                ? c.cardBackgroundHover
                : c.backgroundSurface);
      final shadowToken = custom != null
          ? _resolveCardShadow(
              pressed
                  ? custom.pressed.shadow
                  : hovered
                  ? custom.hover.shadow
                  : selected
                  ? custom.selected.shadow
                  : custom.shadow,
              theme,
            )
          : theme.shadow.subtle;
      final borderColor = custom != null
          ? (selected
                ? (resolveVariantColor(custom.selected.borderColor, theme) ??
                      c.cardBorderSelected)
                : pressed
                ? resolveVariantColor(custom.pressed.borderColor, theme)
                : hovered
                ? resolveVariantColor(custom.hover.borderColor, theme)
                : resolveVariantColor(custom.borderColor, theme))
          : (selected ? c.cardBorderSelected : c.borderDefault);
      final borderWidth = selected
          ? theme.border.widthThick
          : custom != null
          ? resolveVariantBorderWidth(custom.borderWidth, theme)
          : theme.border.widthThin;
      return w.Container(
        decoration: w.BoxDecoration(
          color: fill,
          borderRadius: corner,
          boxShadow: shadowToken != null ? [shadowToken.toBoxShadow()] : null,
        ),
        foregroundDecoration: borderColor != null && borderWidth > 0
            ? w.BoxDecoration(
                border: w.Border.all(color: borderColor, width: borderWidth),
                borderRadius: corner,
              )
            : null,
        clipBehavior: w.Clip.antiAlias,
        child: w.Column(
          crossAxisAlignment: w.CrossAxisAlignment.stretch,
          mainAxisSize: w.MainAxisSize.min,
          children: [
            ?media,
            w.Padding(
              padding: w.EdgeInsets.all(flush ? 0 : theme.space.s4),
              child: w.Column(
                crossAxisAlignment: w.CrossAxisAlignment.stretch,
                spacing: flush ? 0 : theme.space.s4,
                children: [
                  if (title != null || description != null || actions != null)
                    w.Row(
                      crossAxisAlignment: w.CrossAxisAlignment.start,
                      spacing: theme.space.s3,
                      children: [
                        w.Expanded(
                          child: w.Column(
                            crossAxisAlignment: w.CrossAxisAlignment.start,
                            spacing: theme.space.s0_5,
                            children: [
                              if (title case final title?)
                                Text(
                                  title,
                                  variant: TextVariant.heading,
                                  tone: TextTone.inherit,
                                  heading: true,
                                ),
                              if (description case final desc?)
                                Text(
                                  desc,
                                  variant: TextVariant.detail,
                                  tone: TextTone.secondary,
                                ),
                            ],
                          ),
                        ),
                        ?actions,
                      ],
                    ),
                  ?child,
                ],
              ),
            ),
          ],
        ),
      );
    }

    return onPressed == null
        ? buildCard(false, false)
        : w.Semantics(
            button: true,
            selected: selected,
            child: Pressable(
              onPressed: onPressed,
              radius: corner,
              builder: buildCard,
              minTarget: false,
            ),
          );
  }
}

class ListRow extends w.StatelessWidget {
  const ListRow({
    super.key,
    required this.title,
    this.description,
    this.leading,
    this.trailing,
    this.chevron = false,
    this.onPressed,
    this.disabled = false,
    this.selected = false,
    this.compact = false,
  });
  final String title;
  final String? description;
  final w.Widget? leading, trailing;
  final w.VoidCallback? onPressed;
  final bool chevron, disabled, selected, compact;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    w.Widget row(bool pressed, bool hovered) => w.Container(
      constraints: w.BoxConstraints(
        minHeight: compact ? theme.sizes.listRowCompact : theme.sizes.listRow,
      ),
      padding: w.EdgeInsets.symmetric(
        horizontal: theme.space.s4,
        vertical: compact ? theme.space.s1 : theme.space.s2,
      ),
      color: selected
          ? (pressed || hovered
                ? c.listRowBackgroundSelectedHover
                : c.listRowBackgroundSelected)
          : pressed
          ? c.listRowBackgroundPressed
          : hovered
          ? c.listRowBackgroundHover
          : null,
      child: w.Row(
        spacing: theme.space.s3,
        children: [
          ?leading,
          w.Expanded(
            child: w.Column(
              crossAxisAlignment: w.CrossAxisAlignment.start,
              mainAxisSize: w.MainAxisSize.min,
              spacing: theme.space.s0_5,
              children: [
                Text(
                  title,
                  variant: selected
                      ? TextVariant.bodyStrong
                      : compact
                      ? TextVariant.label
                      : TextVariant.body,
                  tone: disabled ? TextTone.secondary : TextTone.primary,
                ),
                if (description case final desc?)
                  Text(
                    desc,
                    variant: compact
                        ? TextVariant.footnote
                        : TextVariant.detail,
                    tone: TextTone.secondary,
                  ),
              ],
            ),
          ),
          ?trailing,
          if (chevron)
            Icon(
              IconName.chevronRight,
              directional: true,
              color: c.textSecondary,
              size: IconSize.sm,
            ),
        ],
      ),
    );
    return onPressed == null
        ? row(false, false)
        : w.Semantics(
            button: true,
            enabled: !disabled,
            selected: selected,
            child: Pressable(
              onPressed: disabled ? null : onPressed,
              builder: row,
            ),
          );
  }
}

enum ThumbnailRatio { ratio16x9, ratio1x1, ratio4x3, ratio9x16 }

class Thumbnail extends w.StatelessWidget {
  const Thumbnail({
    super.key,
    this.src,
    this.alt = '',
    this.ratio,
    this.badge,
    this.progress,
  });
  final w.ImageProvider? src;
  final String alt;

  /// Without one, it is the closest [Defaults]' or 16:9.
  final ThumbnailRatio? ratio;
  final String? badge;
  final double? progress;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final ratioValue = switch (ratio ??
        Defaults.of(context).thumbnail.ratio ??
        ThumbnailRatio.ratio16x9) {
      ThumbnailRatio.ratio16x9 => 16 / 9,
      ThumbnailRatio.ratio1x1 => 1.0,
      ThumbnailRatio.ratio4x3 => 4 / 3,
      ThumbnailRatio.ratio9x16 => 9 / 16,
    };
    final placeholder = w.ColoredBox(
      color: c.thumbnailBackground,
      child: w.Center(
        child: Icon(IconName.image, size: IconSize.xl, color: c.thumbnailIcon),
      ),
    );
    final fraction = (progress ?? 0).clamp(0.0, 1.0);
    final drawing = w.AspectRatio(
      aspectRatio: ratioValue,
      child: w.ClipRRect(
        borderRadius: w.BorderRadius.circular(theme.radius.md),
        child: w.Stack(
          fit: w.StackFit.expand,
          children: [
            if (src case final src?)
              w.Image(
                image: src,
                fit: w.BoxFit.cover,
                frameBuilder: (_, child, frame, sync) =>
                    sync || frame != null ? child : placeholder,
                errorBuilder: (_, _, _) => placeholder,
              )
            else
              placeholder,
            if (badge case final badge?)
              w.PositionedDirectional(
                end: theme.space.s2,
                bottom: theme.space.s2,
                child: Badge(label: badge, tone: BadgeTone.overlay),
              ),
            if (fraction > 0)
              w.PositionedDirectional(
                start: 0,
                end: 0,
                bottom: 0,
                height: theme.space.s1,
                child: w.Container(
                  color: c.overlayBackground,
                  alignment: w.AlignmentDirectional.centerStart,
                  child: w.FractionallySizedBox(
                    heightFactor: 1,
                    widthFactor: fraction,
                    child: w.ColoredBox(color: c.overlayAccent),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
    return alt.isEmpty
        ? w.ExcludeSemantics(child: drawing)
        : w.Semantics(
            image: true,
            label: alt,
            excludeSemantics: true,
            child: drawing,
          );
  }
}

enum MediaLayout { vertical, horizontal }

class MediaCard extends w.StatelessWidget {
  const MediaCard({
    super.key,
    required this.title,
    this.layout,
    this.src,
    this.alt = '',
    this.ratio = ThumbnailRatio.ratio16x9,
    this.badge,
    this.progress,
    this.meta = const [],
    this.leading,
    this.action,
    this.onPressed,
  });
  final String title, alt;

  /// Without one, it is the closest [Defaults]' or `vertical`.
  final MediaLayout? layout;
  final w.ImageProvider? src;
  final ThumbnailRatio ratio;
  final String? badge;
  final double? progress;
  final List<String> meta;
  final w.Widget? leading, action;
  final w.VoidCallback? onPressed;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final layout =
        this.layout ??
        Defaults.of(context).mediaCard.layout ??
        MediaLayout.vertical;
    final corner = w.BorderRadius.circular(theme.radius.lg);
    final image = Thumbnail(
      src: src,
      alt: alt,
      ratio: ratio,
      badge: badge,
      progress: progress,
    );
    final text = w.Row(
      crossAxisAlignment: w.CrossAxisAlignment.start,
      spacing: theme.space.s3,
      children: [
        if (layout == MediaLayout.vertical && leading != null) leading!,
        w.Expanded(
          child: w.Column(
            crossAxisAlignment: w.CrossAxisAlignment.start,
            spacing: theme.space.s0_5,
            children: [
              Text(
                title,
                variant: TextVariant.bodyStrong,
                tone: TextTone.inherit,
                maxLines: 2,
              ),
              for (final detail in meta)
                Text(
                  detail,
                  variant: TextVariant.detail,
                  tone: TextTone.secondary,
                  maxLines: 1,
                ),
            ],
          ),
        ),
        ?action,
      ],
    );
    w.Widget body(bool pressed, bool hovered) => w.Container(
      padding: w.EdgeInsets.all(theme.space.s2),
      decoration: w.BoxDecoration(
        color: pressed
            ? c.cardBackgroundPressed
            : hovered
            ? c.cardBackgroundHover
            : null,
        borderRadius: corner,
      ),
      child: layout == MediaLayout.vertical
          ? w.Column(
              mainAxisSize: w.MainAxisSize.min,
              spacing: theme.space.s3,
              children: [image, text],
            )
          : w.Row(
              crossAxisAlignment: w.CrossAxisAlignment.start,
              spacing: theme.space.s3,
              children: [
                w.Flexible(flex: 2, child: image),
                w.Expanded(flex: 3, child: text),
              ],
            ),
    );
    return onPressed == null
        ? body(false, false)
        : w.Semantics(
            container: true,
            button: true,
            explicitChildNodes: action != null,
            child: Pressable(
              onPressed: onPressed,
              builder: body,
              minTarget: false,
              radius: corner,
            ),
          );
  }
}
