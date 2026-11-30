import 'package:flutter/foundation.dart'
    show TargetPlatform, defaultTargetPlatform;
import 'package:flutter/widgets.dart';

import 'tokens/tokens.g.dart';
import 'tokens/types.dart';

/// What the components under an [AcmeTheme] draw with: the token values of a theme, in a color
/// mode and for an input device. An app's own widgets read the same values with
/// `AcmeTheme.of(context)`: `theme.colors.textSecondary`, `theme.space.s4`.
@immutable
final class AcmeThemeData {
  const AcmeThemeData({
    this.tokens = defaultTheme,
    required this.brightness,
    required this.input,
    this.reducedMotion = false,
    this.fontFamily,
  });

  /// The token values of both modes and both input devices.
  final ThemeTokens tokens;

  final Brightness brightness;

  /// The input device the sizes are for.
  final Input input;

  /// Whether the person asked the system for less motion. Animations jump instead.
  final bool reducedMotion;

  /// A family the app has bundled, such as Pretendard. Without one, text uses the system font.
  final String? fontFamily;

  /// The colors of the mode in effect.
  ColorTokens get colors => tokens.colors(brightness);

  /// The control sizes of the input device in effect.
  SizeTokens get sizes => tokens.sizes(input);

  SpaceTokens get space => tokens.space;
  RadiusTokens get radius => tokens.radius;
  BorderTokens get border => tokens.border;
  FocusTokens get focus => tokens.focus;
  FontTokens get font => tokens.font;
  TypographyTokens get typography => tokens.typography;
  MotionTokens get motion => tokens.motion;
  ShadowTokens get shadow => tokens.shadow;
  GlassTokens get glass => tokens.glass;

  /// How long an animation of [duration] takes: no time at all when less motion was asked for.
  Duration duration(Duration duration) =>
      reducedMotion ? Duration.zero : duration;

  /// A type role, in a color and in the theme's family.
  TextStyle text(TextStyle role, Color color) =>
      role.copyWith(color: color, fontFamily: fontFamily);

  @override
  bool operator ==(Object other) =>
      other is AcmeThemeData &&
      identical(other.tokens, tokens) &&
      other.brightness == brightness &&
      other.input == input &&
      other.reducedMotion == reducedMotion &&
      other.fontFamily == fontFamily;

  @override
  int get hashCode => Object.hash(
    identityHashCode(tokens),
    brightness,
    input,
    reducedMotion,
    fontFamily,
  );
}

/// The input device a platform is used with, unless the app says otherwise: a pointer on the
/// desktop, and touch on phones and tablets.
Input get platformInput => switch (defaultTargetPlatform) {
  TargetPlatform.macOS ||
  TargetPlatform.windows ||
  TargetPlatform.linux => Input.pointer,
  _ => Input.touch,
};

/// Gives the components under it their tokens: the colors of [theme] for [brightness], its sizes
/// for [input], and its shared values. It may be placed around the whole app or any part of it,
/// and one inside another applies to its own part only. What it is not given, it takes from the
/// [AcmeTheme] around it.
class AcmeTheme extends StatelessWidget {
  const AcmeTheme({
    super.key,
    this.brightness,
    this.input,
    this.theme,
    this.fontFamily,
    required this.child,
  });

  /// The color mode. Without one, it is the mode of the [AcmeTheme] around this one, or the
  /// system's when there is none.
  final Brightness? brightness;

  /// The input device the sizes are for. Without one, it is that of the [AcmeTheme] around this
  /// one, or the platform's: [platformInput].
  final Input? input;

  /// The token values. Without one, it is the theme around this one, or [defaultTheme].
  final ThemeTokens? theme;

  /// A family the app has bundled. Without one, it is that of the [AcmeTheme] around this one.
  final String? fontFamily;

  final Widget child;

  static AcmeThemeData of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<_AcmeThemeScope>();
    assert(scope != null, 'No AcmeTheme above this widget');
    return scope!.data;
  }

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.maybeOf(context);
    final outer = context
        .dependOnInheritedWidgetOfExactType<_AcmeThemeScope>()
        ?.data;
    final data = AcmeThemeData(
      tokens: theme ?? outer?.tokens ?? defaultTheme,
      brightness:
          brightness ??
          outer?.brightness ??
          media?.platformBrightness ??
          Brightness.light,
      input: input ?? outer?.input ?? platformInput,
      reducedMotion: media?.disableAnimations ?? false,
      fontFamily: fontFamily ?? outer?.fontFamily,
    );
    final colors = data.colors;
    return _AcmeThemeScope(
      data: data,
      child: DefaultTextStyle(
        style: data.text(data.typography.body, colors.textPrimary),
        child: DefaultSelectionStyle(
          cursorColor: colors.accentDefault,
          selectionColor: colors.accentSubtle,
          child: child,
        ),
      ),
    );
  }
}

class _AcmeThemeScope extends InheritedWidget {
  const _AcmeThemeScope({required this.data, required super.child});

  final AcmeThemeData data;

  @override
  bool updateShouldNotify(_AcmeThemeScope oldWidget) => data != oldWidget.data;
}
