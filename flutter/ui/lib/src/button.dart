import 'package:flutter/widgets.dart' hide Icon;

import 'defaults.dart';
import 'icon.dart';
import 'indicators.dart';
import 'labels.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';
import 'tokens/types.dart';

/// Either a built-in [ButtonVariant] or a project-defined [CustomButtonVariant] exported by
/// `xds export-variants --format flutter`.
sealed class ButtonVariantStyle {
  const ButtonVariantStyle();

  /// The canonical variant identifier.
  String get variantName => switch (this) {
    ButtonVariant v => v.name,
    CustomButtonVariant c => c.name,
  };
}

enum ButtonVariant implements ButtonVariantStyle {
  primary,
  secondary,
  ghost,
  danger;

  @override
  String get variantName => name;
}

enum ControlSize { sm, md, lg }

/// A token-driven color reference for a [ButtonAppearanceSpec].
sealed class ButtonColorRef {
  const ButtonColorRef();

  const factory ButtonColorRef.transparent() = _TransparentButtonColorRef;
  const factory ButtonColorRef.none() = _NoneButtonColorRef;
  const factory ButtonColorRef.token(ColorToken token) = _TokenButtonColorRef;
  const factory ButtonColorRef.custom({
    required String name,
    required Color light,
    required Color dark,
    Color? lightMore,
    Color? darkMore,
  }) = _CustomButtonColorRef;
}

final class _TransparentButtonColorRef extends ButtonColorRef {
  const _TransparentButtonColorRef();
}

final class _NoneButtonColorRef extends ButtonColorRef {
  const _NoneButtonColorRef();
}

final class _TokenButtonColorRef extends ButtonColorRef {
  const _TokenButtonColorRef(this.token);
  final ColorToken token;

  @override
  bool operator ==(Object other) =>
      other is _TokenButtonColorRef && other.token == token;

  @override
  int get hashCode => token.hashCode;
}

final class _CustomButtonColorRef extends ButtonColorRef {
  const _CustomButtonColorRef({
    required this.name,
    required this.light,
    required this.dark,
    this.lightMore,
    this.darkMore,
  });
  final String name;
  final Color light;
  final Color dark;
  final Color? lightMore;
  final Color? darkMore;

  @override
  bool operator ==(Object other) =>
      other is _CustomButtonColorRef &&
      other.name == name &&
      other.light == light &&
      other.dark == dark &&
      other.lightMore == lightMore &&
      other.darkMore == darkMore;

  @override
  int get hashCode => Object.hash(name, light, dark, lightMore, darkMore);
}

enum ButtonBorderWidthRef { none, thin, thick }

enum ButtonShadowRef { none, subtle, raised, overlay }

enum ButtonRadiusRef { inherit, sm, md, lg, xl, full }

@immutable
final class ButtonStateSpec {
  const ButtonStateSpec({
    required this.background,
    required this.foreground,
    this.borderColor = const ButtonColorRef.none(),
    this.shadow = ButtonShadowRef.none,
  });
  final ButtonColorRef background;
  final ButtonColorRef foreground;
  final ButtonColorRef borderColor;
  final ButtonShadowRef shadow;

  @override
  bool operator ==(Object other) =>
      other is ButtonStateSpec &&
      other.background == background &&
      other.foreground == foreground &&
      other.borderColor == borderColor &&
      other.shadow == shadow;

  @override
  int get hashCode => Object.hash(background, foreground, borderColor, shadow);
}

@immutable
final class ButtonSelectedStateSpec {
  const ButtonSelectedStateSpec({
    required this.background,
    ButtonColorRef? backgroundHover,
    ButtonColorRef? backgroundPressed,
    required this.foreground,
    this.borderColor = const ButtonColorRef.none(),
    this.shadow = ButtonShadowRef.none,
    this.fillIcon = true,
  }) : backgroundHover = backgroundHover ?? background,
       backgroundPressed = backgroundPressed ?? background;
  final ButtonColorRef background;
  final ButtonColorRef backgroundHover;
  final ButtonColorRef backgroundPressed;
  final ButtonColorRef foreground;
  final ButtonColorRef borderColor;
  final ButtonShadowRef shadow;
  final bool fillIcon;

  @override
  bool operator ==(Object other) =>
      other is ButtonSelectedStateSpec &&
      other.background == background &&
      other.backgroundHover == backgroundHover &&
      other.backgroundPressed == backgroundPressed &&
      other.foreground == foreground &&
      other.borderColor == borderColor &&
      other.shadow == shadow &&
      other.fillIcon == fillIcon;

  @override
  int get hashCode => Object.hash(
    background,
    backgroundHover,
    backgroundPressed,
    foreground,
    borderColor,
    shadow,
    fillIcon,
  );
}

@immutable
final class ButtonDisabledStateSpec {
  const ButtonDisabledStateSpec({
    required this.background,
    required this.foreground,
    this.borderColor = const ButtonColorRef.none(),
  });
  final ButtonColorRef background;
  final ButtonColorRef foreground;
  final ButtonColorRef borderColor;

  @override
  bool operator ==(Object other) =>
      other is ButtonDisabledStateSpec &&
      other.background == background &&
      other.foreground == foreground &&
      other.borderColor == borderColor;

  @override
  int get hashCode => Object.hash(background, foreground, borderColor);
}

@immutable
final class ButtonAppearanceSpec {
  const ButtonAppearanceSpec({
    required this.background,
    required this.foreground,
    this.borderColor = const ButtonColorRef.none(),
    this.borderWidth = ButtonBorderWidthRef.none,
    this.shadow = ButtonShadowRef.none,
    this.radius = ButtonRadiusRef.inherit,
    required this.hover,
    required this.pressed,
    this.selected,
    required this.disabled,
    this.reserveBorderWhenSelectable = false,
  });
  final ButtonColorRef background;
  final ButtonColorRef foreground;
  final ButtonColorRef borderColor;
  final ButtonBorderWidthRef borderWidth;
  final ButtonShadowRef shadow;
  final ButtonRadiusRef radius;
  final ButtonStateSpec hover;
  final ButtonStateSpec pressed;
  final ButtonSelectedStateSpec? selected;
  final ButtonDisabledStateSpec disabled;
  final bool reserveBorderWhenSelectable;

  @override
  bool operator ==(Object other) =>
      other is ButtonAppearanceSpec &&
      other.background == background &&
      other.foreground == foreground &&
      other.borderColor == borderColor &&
      other.borderWidth == borderWidth &&
      other.shadow == shadow &&
      other.radius == radius &&
      other.hover == hover &&
      other.pressed == pressed &&
      other.selected == selected &&
      other.disabled == disabled &&
      other.reserveBorderWhenSelectable == reserveBorderWhenSelectable;

  @override
  int get hashCode => Object.hash(
    background,
    foreground,
    borderColor,
    borderWidth,
    shadow,
    radius,
    hover,
    pressed,
    selected,
    disabled,
    reserveBorderWhenSelectable,
  );
}

/// A validated, project-defined visual variant for [Button] and [IconButton], typically generated
/// by `xds export-variants --format flutter`.
@immutable
final class CustomButtonVariant implements ButtonVariantStyle {
  const CustomButtonVariant({
    required this.name,
    required this.base,
    required this.appearance,
    this.description,
  });
  final String name;
  final ButtonVariant base;
  final ButtonAppearanceSpec appearance;
  final String? description;

  @override
  String get variantName => name;

  @override
  bool operator ==(Object other) =>
      other is CustomButtonVariant &&
      other.name == name &&
      other.base == base &&
      other.appearance == appearance &&
      other.description == description;

  @override
  int get hashCode => Object.hash(name, base, appearance, description);
}

class _ResolvedState {
  const _ResolvedState({
    required this.background,
    required this.foreground,
    required this.borderColor,
    required this.shadow,
  });
  final Color? background;
  final Color foreground;
  final Color? borderColor;
  final ShadowToken? shadow;
}

class _ResolvedSelected {
  const _ResolvedSelected({
    required this.background,
    required this.backgroundHover,
    required this.backgroundPressed,
    required this.foreground,
    required this.borderColor,
    required this.shadow,
    required this.fillIcon,
  });
  final Color? background;
  final Color? backgroundHover;
  final Color? backgroundPressed;
  final Color foreground;
  final Color? borderColor;
  final ShadowToken? shadow;
  final bool fillIcon;
}

class _ResolvedAppearance {
  const _ResolvedAppearance({
    required this.background,
    required this.foreground,
    required this.borderColor,
    required this.borderWidth,
    required this.shadow,
    required this.radius,
    required this.hover,
    required this.pressed,
    required this.selected,
    required this.disabledBackground,
    required this.disabledForeground,
    required this.disabledBorderColor,
  });
  final Color? background;
  final Color foreground;
  final Color? borderColor;
  final double borderWidth;
  final ShadowToken? shadow;
  final double radius;
  final _ResolvedState hover;
  final _ResolvedState pressed;
  final _ResolvedSelected? selected;
  final Color? disabledBackground;
  final Color disabledForeground;
  final Color? disabledBorderColor;
}

/// Resolves a [ButtonColorRef] against [theme] (shared by custom Button, Badge, and Banner specs).
Color? resolveVariantColor(ButtonColorRef ref, AcmeThemeData theme) =>
    switch (ref) {
      _NoneButtonColorRef() => null,
      _TransparentButtonColorRef() => const Color(0x00000000),
      _TokenButtonColorRef(:final token) => theme.colors.color(token),
      _CustomButtonColorRef(
        :final light,
        :final dark,
        :final lightMore,
        :final darkMore,
      ) =>
        theme.contrast == Contrast.more
            ? (theme.brightness == Brightness.dark
                  ? (darkMore ?? dark)
                  : (lightMore ?? light))
            : (theme.brightness == Brightness.dark ? dark : light),
    };

/// Resolves a [ButtonBorderWidthRef] against [theme].
double resolveVariantBorderWidth(
  ButtonBorderWidthRef ref,
  AcmeThemeData theme,
) => _resolveBorderWidth(ref, theme);

/// The color of a fill, or null for one that draws nothing. It asks for the resolved color and not
/// for the kind of [ref], which only this library can tell: an app's copy of this file
/// (`xds eject`) takes [ButtonColorRef] from the package.
Color? _resolveFill(ButtonColorRef ref, AcmeThemeData theme) {
  final color = resolveVariantColor(ref, theme);
  return color?.a == 0 ? null : color;
}

Color _resolveFg(ButtonColorRef ref, AcmeThemeData theme) =>
    resolveVariantColor(ref, theme) ?? theme.colors.textPrimary;

ShadowToken? _resolveShadow(ButtonShadowRef ref, AcmeThemeData theme) =>
    switch (ref) {
      ButtonShadowRef.none => null,
      ButtonShadowRef.subtle => theme.shadow.subtle,
      ButtonShadowRef.raised => theme.shadow.raised,
      ButtonShadowRef.overlay => theme.shadow.overlay,
    };

double _resolveBorderWidth(ButtonBorderWidthRef ref, AcmeThemeData theme) =>
    switch (ref) {
      ButtonBorderWidthRef.none => 0,
      ButtonBorderWidthRef.thin => theme.border.widthThin,
      ButtonBorderWidthRef.thick => theme.border.widthThick,
    };

double _resolveRadius(ButtonRadiusRef ref, AcmeThemeData theme) =>
    switch (ref) {
      ButtonRadiusRef.inherit => theme.sizes.buttonRadius,
      ButtonRadiusRef.sm => theme.radius.sm,
      ButtonRadiusRef.md => theme.radius.md,
      ButtonRadiusRef.lg => theme.radius.lg,
      ButtonRadiusRef.xl => theme.radius.xl,
      ButtonRadiusRef.full => theme.radius.full,
    };

_ResolvedAppearance _resolveAppearance(
  ButtonVariantStyle variant,
  AcmeThemeData theme,
) {
  final c = theme.colors;
  switch (variant) {
    case CustomButtonVariant(:final appearance):
      final sel = appearance.selected;
      return _ResolvedAppearance(
        background: _resolveFill(appearance.background, theme),
        foreground: _resolveFg(appearance.foreground, theme),
        borderColor: resolveVariantColor(appearance.borderColor, theme),
        borderWidth: _resolveBorderWidth(appearance.borderWidth, theme),
        shadow: _resolveShadow(appearance.shadow, theme),
        radius: _resolveRadius(appearance.radius, theme),
        hover: _ResolvedState(
          background: _resolveFill(appearance.hover.background, theme),
          foreground: _resolveFg(appearance.hover.foreground, theme),
          borderColor: resolveVariantColor(appearance.hover.borderColor, theme),
          shadow: _resolveShadow(appearance.hover.shadow, theme),
        ),
        pressed: _ResolvedState(
          background: _resolveFill(appearance.pressed.background, theme),
          foreground: _resolveFg(appearance.pressed.foreground, theme),
          borderColor: resolveVariantColor(
            appearance.pressed.borderColor,
            theme,
          ),
          shadow: _resolveShadow(appearance.pressed.shadow, theme),
        ),
        selected: sel == null
            ? null
            : _ResolvedSelected(
                background: _resolveFill(sel.background, theme),
                backgroundHover: _resolveFill(sel.backgroundHover, theme),
                backgroundPressed: _resolveFill(sel.backgroundPressed, theme),
                foreground: _resolveFg(sel.foreground, theme),
                borderColor: resolveVariantColor(sel.borderColor, theme),
                shadow: _resolveShadow(sel.shadow, theme),
                fillIcon: sel.fillIcon,
              ),
        disabledBackground: _resolveFill(appearance.disabled.background, theme),
        disabledForeground: _resolveFg(appearance.disabled.foreground, theme),
        disabledBorderColor: resolveVariantColor(
          appearance.disabled.borderColor,
          theme,
        ),
      );
    case ButtonVariant.primary:
      return _ResolvedAppearance(
        background: c.buttonPrimaryBackground,
        foreground: c.buttonPrimaryText,
        borderColor: null,
        borderWidth: 0,
        shadow: theme.shadow.subtle,
        radius: theme.sizes.buttonRadius,
        hover: _ResolvedState(
          background: c.buttonPrimaryBackgroundHover,
          foreground: c.buttonPrimaryText,
          borderColor: null,
          shadow: theme.shadow.subtle,
        ),
        pressed: _ResolvedState(
          background: c.buttonPrimaryBackgroundPressed,
          foreground: c.buttonPrimaryText,
          borderColor: null,
          shadow: theme.shadow.subtle,
        ),
        selected: null,
        disabledBackground: c.buttonDisabledBackground,
        disabledForeground: c.buttonDisabledText,
        disabledBorderColor: null,
      );
    case ButtonVariant.secondary:
      return _ResolvedAppearance(
        background: c.buttonSecondaryBackground,
        foreground: c.buttonSecondaryText,
        borderColor: c.buttonSecondaryBorder,
        borderWidth: theme.border.widthThin,
        shadow: theme.shadow.subtle,
        radius: theme.sizes.buttonRadius,
        hover: _ResolvedState(
          background: c.buttonSecondaryBackgroundHover,
          foreground: c.buttonSecondaryText,
          borderColor: c.buttonSecondaryBorder,
          shadow: theme.shadow.subtle,
        ),
        pressed: _ResolvedState(
          background: c.buttonSecondaryBackgroundPressed,
          foreground: c.buttonSecondaryText,
          borderColor: c.buttonSecondaryBorder,
          shadow: theme.shadow.subtle,
        ),
        selected: _ResolvedSelected(
          background: c.buttonSelectedBackground,
          backgroundHover: c.buttonSelectedBackgroundHover,
          backgroundPressed: c.buttonSelectedBackgroundPressed,
          foreground: c.buttonSelectedText,
          borderColor: c.buttonSelectedBorder,
          shadow: theme.shadow.subtle,
          fillIcon: true,
        ),
        disabledBackground: c.buttonDisabledBackground,
        disabledForeground: c.buttonDisabledText,
        disabledBorderColor: null,
      );
    case ButtonVariant.ghost:
      return _ResolvedAppearance(
        background: const Color(0x00000000),
        foreground: c.buttonGhostText,
        borderColor: null,
        borderWidth: 0,
        shadow: null,
        radius: theme.sizes.buttonRadius,
        hover: _ResolvedState(
          background: c.buttonGhostBackgroundHover,
          foreground: c.buttonGhostText,
          borderColor: null,
          shadow: null,
        ),
        pressed: _ResolvedState(
          background: c.buttonGhostBackgroundPressed,
          foreground: c.buttonGhostText,
          borderColor: null,
          shadow: null,
        ),
        selected: _ResolvedSelected(
          background: c.buttonSelectedBackground,
          backgroundHover: c.buttonSelectedBackgroundHover,
          backgroundPressed: c.buttonSelectedBackgroundPressed,
          foreground: c.buttonSelectedText,
          borderColor: c.buttonSelectedBorder,
          shadow: null,
          fillIcon: true,
        ),
        disabledBackground: null,
        disabledForeground: c.buttonDisabledText,
        disabledBorderColor: null,
      );
    case ButtonVariant.danger:
      return _ResolvedAppearance(
        background: c.buttonDangerBackground,
        foreground: c.buttonDangerText,
        borderColor: null,
        borderWidth: 0,
        shadow: theme.shadow.subtle,
        radius: theme.sizes.buttonRadius,
        hover: _ResolvedState(
          background: c.buttonDangerBackgroundHover,
          foreground: c.buttonDangerText,
          borderColor: null,
          shadow: theme.shadow.subtle,
        ),
        pressed: _ResolvedState(
          background: c.buttonDangerBackgroundPressed,
          foreground: c.buttonDangerText,
          borderColor: null,
          shadow: theme.shadow.subtle,
        ),
        selected: null,
        disabledBackground: c.buttonDisabledBackground,
        disabledForeground: c.buttonDisabledText,
        disabledBorderColor: null,
      );
  }
}

class Button extends StatelessWidget {
  const Button({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant,
    this.size,
    this.disabled = false,
    this.loading = false,
    this.fullWidth = false,
    this.selected,
    this.iconStart,
    this.iconEnd,
  });
  final String label;
  final VoidCallback? onPressed;

  /// Without one, it is the closest [Defaults]' or `secondary`.
  final ButtonVariantStyle? variant;

  /// Without one, it is the closest [Defaults]' or `md`.
  final ControlSize? size;
  final bool disabled, loading, fullWidth;
  final bool? selected;
  final IconName? iconStart, iconEnd;
  @override
  Widget build(BuildContext context) {
    final defaults = Defaults.of(context).button;
    return _Action(
      label: label,
      onPressed: onPressed,
      variant: variant ?? defaults.variant ?? ButtonVariant.secondary,
      size: size ?? defaults.size ?? ControlSize.md,
      disabled: disabled,
      loading: loading,
      fullWidth: fullWidth,
      selected: selected,
      iconStart: iconStart,
      iconEnd: iconEnd,
    );
  }
}

class IconButton extends StatelessWidget {
  const IconButton({
    super.key,
    required this.label,
    required this.icon,
    required this.onPressed,
    this.variant,
    this.size,
    this.disabled = false,
    this.loading = false,
    this.selected,
  });
  final String label;
  final VoidCallback? onPressed;
  final IconName icon;

  /// Without one, it is the closest [Defaults]' or `ghost`.
  final ButtonVariantStyle? variant;

  /// Without one, it is the closest [Defaults]' or `md`.
  final ControlSize? size;
  final bool disabled, loading;
  final bool? selected;
  @override
  Widget build(BuildContext context) {
    final defaults = Defaults.of(context).iconButton;
    return _Action(
      label: label,
      onPressed: onPressed,
      variant: variant ?? defaults.variant ?? ButtonVariant.ghost,
      size: size ?? defaults.size ?? ControlSize.md,
      disabled: disabled,
      loading: loading,
      fullWidth: false,
      selected: selected,
      iconStart: icon,
      iconOnly: true,
    );
  }
}

class _Action extends StatelessWidget {
  const _Action({
    required this.label,
    required this.onPressed,
    required this.variant,
    required this.size,
    required this.disabled,
    required this.loading,
    required this.fullWidth,
    this.selected,
    this.iconStart,
    this.iconEnd,
    this.iconOnly = false,
  });
  final String label;
  final VoidCallback? onPressed;
  final ButtonVariantStyle variant;
  final ControlSize size;
  final bool disabled, loading, fullWidth, iconOnly;
  final bool? selected;
  final IconName? iconStart, iconEnd;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final inactive = disabled || onPressed == null;
    final appearance = _resolveAppearance(variant, theme);
    final selectedSpec = appearance.selected;
    final on = selected == true && !inactive && selectedSpec != null;
    final fillIcon = on && selectedSpec.fillIcon;
    final height = switch (size) {
      ControlSize.sm => theme.sizes.controlSm,
      ControlSize.md => theme.sizes.controlMd,
      ControlSize.lg => theme.sizes.controlLg,
    };
    final padding = switch (size) {
      ControlSize.sm => theme.space.s3,
      ControlSize.md => theme.space.s4,
      ControlSize.lg => theme.space.s6,
    };
    final corner = BorderRadius.circular(appearance.radius);
    final iconSize = size == ControlSize.lg ? IconSize.md : IconSize.sm;
    final enabled = !inactive && !loading;
    final outlineWidth = appearance.borderWidth > 0
        ? appearance.borderWidth
        : theme.border.widthThin;

    return Semantics(
      button: true,
      enabled: enabled,
      toggled: selected,
      label: label,
      value: loading ? Labels.of(context).stateLoading : null,
      child: Pressable(
        onPressed: enabled ? onPressed : null,
        radius: corner,
        alignment: iconOnly
            ? AlignmentDirectional.center
            : AlignmentDirectional.centerStart,
        builder: (pressed, hovered) {
          final fill = inactive
              ? appearance.disabledBackground
              : on
              ? (pressed
                    ? selectedSpec.backgroundPressed
                    : hovered
                    ? selectedSpec.backgroundHover
                    : selectedSpec.background)
              : (pressed
                    ? appearance.pressed.background
                    : hovered
                    ? appearance.hover.background
                    : appearance.background);
          final color = inactive
              ? appearance.disabledForeground
              : on
              ? selectedSpec.foreground
              : (pressed
                    ? appearance.pressed.foreground
                    : hovered
                    ? appearance.hover.foreground
                    : appearance.foreground);
          final outline = inactive
              ? appearance.disabledBorderColor
              : on
              ? selectedSpec.borderColor
              : (pressed
                    ? appearance.pressed.borderColor
                    : hovered
                    ? appearance.hover.borderColor
                    : appearance.borderColor);
          final shadow = inactive
              ? null
              : on
              ? selectedSpec.shadow
              : (pressed
                    ? appearance.pressed.shadow
                    : hovered
                    ? appearance.hover.shadow
                    : appearance.shadow);

          return AnimatedScale(
            scale: pressed ? theme.motion.pressScale : 1,
            curve: theme.motion.easingStandard,
            duration: theme.reducedMotion
                ? Duration.zero
                : theme.motion.durationFast,
            child: Container(
              width: iconOnly
                  ? height
                  : fullWidth
                  ? double.infinity
                  : null,
              constraints: BoxConstraints(minHeight: height, minWidth: height),
              padding: EdgeInsets.symmetric(horizontal: iconOnly ? 0 : padding),
              decoration: BoxDecoration(
                color: fill,
                borderRadius: corner,
                border: outline == null
                    ? null
                    : Border.all(color: outline, width: outlineWidth),
                boxShadow: shadow == null ? null : [shadow.toBoxShadow()],
              ),
              child: ExcludeSemantics(
                child: Row(
                  mainAxisSize: fullWidth ? MainAxisSize.max : MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  spacing: theme.space.s2,
                  children: [
                    if (loading)
                      Spinner(size: ControlSize.sm, color: color)
                    else if (iconStart case final icon?)
                      Icon(
                        icon,
                        size: iconSize,
                        color: color,
                        filled: fillIcon,
                      ),
                    if (!iconOnly)
                      Flexible(
                        child: Text(
                          label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.text(
                            size == ControlSize.lg
                                ? theme.typography.bodyStrong
                                : theme.typography.label,
                            color,
                          ),
                        ),
                      ),
                    if (iconEnd case final icon?)
                      Icon(icon, size: iconSize, color: color),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
