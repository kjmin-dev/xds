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
    this.contrast = Contrast.standard,
    this.density = Density.comfortable,
    this.reducedMotion = false,
    this.fontFamily,
  });

  /// The token values of both modes and both input devices.
  final ThemeTokens tokens;

  final Brightness brightness;

  /// The input device the sizes are for.
  final Input input;

  /// The contrast the colors are drawn at.
  final Contrast contrast;

  /// The layout density the sizes are drawn at.
  final Density density;

  /// Whether the person asked the system for less motion. Animations jump instead.
  final bool reducedMotion;

  /// A family the app has bundled, such as Pretendard. Without one, text takes the families of
  /// the theme's `font.family.sans` that come before the platform's UI font, the first that
  /// the platform has, and otherwise the system font.
  final String? fontFamily;

  /// The families text is drawn in, in order: [fontFamily], or the theme's.
  List<String> get families => fontFamily != null
      ? [fontFamily!]
      : _cachedNativeFamilies(tokens.font.familySans);

  /// The colors of the mode and the contrast in effect.
  ColorTokens get colors =>
      tokens.colors(brightness, more: contrast == Contrast.more);

  /// The control sizes of the input device and density in effect.
  SizeTokens get sizes => tokens.sizes(input, density: density);

  SpaceTokens get space => tokens.space;
  RadiusTokens get radius => tokens.radius;
  BorderTokens get border => tokens.border;
  FocusTokens get focus => tokens.focus;
  FontTokens get font => tokens.font;
  TypographyTokens get typography => tokens.typography;
  MotionTokens get motion => tokens.motionFor(reduced: reducedMotion);
  ShadowTokens get shadow => tokens.shadow;
  GlassTokens get glass => tokens.glass;

  /// How long an animation of [duration] takes: no time at all when less motion was asked for.
  Duration duration(Duration duration) =>
      reducedMotion ? Duration.zero : duration;

  /// A type role, in a color and in the theme's family.
  TextStyle text(TextStyle role, Color color) {
    if (fontFamily case final family?) {
      return role.copyWith(color: color, fontFamily: family);
    }
    final drawn = _cachedNativeFamilies(tokens.font.familySans);
    return role.copyWith(
      color: color,
      fontFamily: drawn.firstOrNull,
      fontFamilyFallback: drawn.length > 1 ? _cachedTail(drawn) : null,
    );
  }

  @override
  bool operator ==(Object other) =>
      other is AcmeThemeData &&
      identical(other.tokens, tokens) &&
      other.brightness == brightness &&
      other.input == input &&
      other.contrast == contrast &&
      other.density == density &&
      other.reducedMotion == reducedMotion &&
      other.fontFamily == fontFamily;

  @override
  int get hashCode => Object.hash(
    identityHashCode(tokens),
    brightness,
    input,
    contrast,
    density,
    reducedMotion,
    fontFamily,
  );
}

final Expando<List<String>> _nativeFamiliesCache = Expando<List<String>>();
final Expando<List<String>> _nativeFamiliesTailCache = Expando<List<String>>();

List<String> _cachedNativeFamilies(List<String> families) {
  final cached = _nativeFamiliesCache[families];
  if (cached != null) return cached;
  final resolved = List<String>.unmodifiable(nativeFamilies(families));
  _nativeFamiliesCache[families] = resolved;
  return resolved;
}

List<String> _cachedTail(List<String> families) {
  final cached = _nativeFamiliesTailCache[families];
  if (cached != null) return cached;
  final tail = List<String>.unmodifiable(families.sublist(1));
  _nativeFamiliesTailCache[families] = tail;
  return tail;
}

/// The families of a CSS `font-family` list that the platform can find by name, as GPUI takes
/// them: those before CSS's names for the platform's UI font, which is what a family Flutter
/// does not find falls back to, without CSS's generic families, which name no font.
List<String> nativeFamilies(List<String> families) {
  const systemUi = {
    '-apple-system',
    'BlinkMacSystemFont',
    'system-ui',
    'ui-sans-serif',
  };
  const generic = {
    'sans-serif',
    'serif',
    'monospace',
    'cursive',
    'fantasy',
    'ui-serif',
    'ui-monospace',
    'ui-rounded',
    'math',
    'emoji',
    'fangsong',
  };
  final found = <String>[];
  for (final family in families) {
    if (systemUi.contains(family)) break;
    if (!generic.contains(family)) found.add(family);
  }
  return found;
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
    this.contrast,
    this.density,
    this.motion,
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

  /// Standard or more contrast. Without one, it is that of the [AcmeTheme] around this one, or
  /// the system's: Increase Contrast on iOS, which Flutter reads as high contrast. Android gives
  /// apps no such setting, and there it is standard.
  final Contrast? contrast;

  /// Comfortable (default) or compact control density. Without one, it is that of the
  /// [AcmeTheme] around this one.
  final Density? density;

  /// Standard or reduced motion. Without one, it inherits from the [AcmeTheme] around this one
  /// or follows `MediaQuery.disableAnimations`.
  final MotionPreference? motion;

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
    final outer = context
        .dependOnInheritedWidgetOfExactType<_AcmeThemeScope>()
        ?.data;
    final resolvedReducedMotion = motion != null
        ? motion == MotionPreference.reduced
        : (outer?.reducedMotion ??
              (MediaQuery.maybeDisableAnimationsOf(context) ?? false));
    final resolvedBrightness =
        brightness ??
        outer?.brightness ??
        MediaQuery.maybePlatformBrightnessOf(context) ??
        Brightness.light;
    final resolvedContrast =
        contrast ??
        outer?.contrast ??
        ((MediaQuery.maybeHighContrastOf(context) ?? false)
            ? Contrast.more
            : Contrast.standard);
    final data = AcmeThemeData(
      tokens: theme ?? outer?.tokens ?? defaultTheme,
      brightness: resolvedBrightness,
      input: input ?? outer?.input ?? platformInput,
      contrast: resolvedContrast,
      density: density ?? outer?.density ?? Density.comfortable,
      reducedMotion: resolvedReducedMotion,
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
