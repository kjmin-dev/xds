import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:acme_ui/acme_ui.dart';
import 'package:flutter_test/flutter_test.dart';

// An option whose values the contract lists one by one, short of `surface`, which only the
// touch clients have: the web libraries' Defaults covers the same ones.
const _enumerated = ['variant', 'size', 'tone', 'shape', 'ratio', 'layout'];

/// A theme made of the default theme's parts, swapped, with corners of its own: whatever a
/// component reads from it differs from the default.
final _custom = ThemeTokens(
  light: defaultTheme.dark,
  dark: defaultTheme.light,
  pointer: defaultTheme.touch,
  touch: defaultTheme.pointer,
  space: defaultTheme.space,
  radius: const RadiusTokens(sm: 1, md: 2, lg: 3, xl: 4, full: 9999),
  border: defaultTheme.border,
  focus: defaultTheme.focus,
  font: defaultTheme.font,
  typography: defaultTheme.typography,
  motion: defaultTheme.motion,
  shadow: defaultTheme.shadow,
  glass: defaultTheme.glass,
);

Widget _host(Widget child) => Directionality(
  textDirection: TextDirection.ltr,
  child: MediaQuery(
    data: const MediaQueryData(),
    child: AcmeTheme(child: Center(child: child)),
  ),
);

void main() {
  testWidgets('a theme inside another keeps what it is not given', (
    tester,
  ) async {
    late AcmeThemeData outer, inner;
    await tester.pumpWidget(
      _host(
        AcmeTheme(
          brightness: Brightness.dark,
          input: Input.pointer,
          theme: _custom,
          child: Builder(
            builder: (context) {
              outer = AcmeTheme.of(context);
              return AcmeTheme(
                brightness: Brightness.light,
                child: Builder(
                  builder: (context) {
                    inner = AcmeTheme.of(context);
                    return const SizedBox();
                  },
                ),
              );
            },
          ),
        ),
      ),
    );
    expect(outer.colors, same(_custom.dark));
    expect(outer.sizes, same(_custom.pointer));
    expect(inner.tokens, same(_custom));
    expect(inner.input, Input.pointer);
    expect(inner.colors, same(_custom.light));
  });

  testWidgets('more contrast follows the system unless a theme sets one', (
    tester,
  ) async {
    late AcmeThemeData system, other, standard;
    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: MediaQuery(
          data: const MediaQueryData(highContrast: true),
          child: AcmeTheme(
            child: Builder(
              builder: (context) {
                system = AcmeTheme.of(context);
                return Column(
                  children: [
                    AcmeTheme(
                      theme: _custom,
                      child: Builder(
                        builder: (context) {
                          other = AcmeTheme.of(context);
                          return const SizedBox();
                        },
                      ),
                    ),
                    AcmeTheme(
                      contrast: Contrast.standard,
                      child: Builder(
                        builder: (context) {
                          standard = AcmeTheme.of(context);
                          return const SizedBox();
                        },
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
    expect(system.contrast, Contrast.more);
    expect(system.colors, same(defaultTheme.lightMore));
    expect(
      system.colors.textSecondary,
      isNot(defaultTheme.light.textSecondary),
    );
    // A theme without colors at more contrast keeps its own there.
    expect(other.contrast, Contrast.more);
    expect(other.colors, same(_custom.light));
    expect(standard.colors, same(defaultTheme.light));
  });

  testWidgets('the components draw with the theme they are given', (
    tester,
  ) async {
    Future<BoxDecoration> badge(ThemeTokens theme) async {
      await tester.pumpWidget(
        _host(
          AcmeTheme(
            brightness: Brightness.light,
            theme: theme,
            child: const Banner(message: 'Saved', tone: BannerTone.success),
          ),
        ),
      );
      final box = tester.widget<Container>(
        find
            .descendant(
              of: find.byType(Banner),
              matching: find.byType(Container),
            )
            .first,
      );
      return box.decoration! as BoxDecoration;
    }

    final plain = await badge(defaultTheme);
    final custom = await badge(_custom);
    expect(plain.color, defaultTheme.light.bannerSuccessBackground);
    expect(custom.color, _custom.light.bannerSuccessBackground);
    expect(custom.borderRadius, BorderRadius.circular(_custom.radius.md));
    expect(plain.borderRadius, BorderRadius.circular(defaultTheme.radius.md));
  });

  testWidgets('a component takes the closest defaults unless it is given an '
      'option', (tester) async {
    final touch = defaultTheme.touch;
    double height(String label) =>
        tester.getSize(find.bySemanticsLabel(label)).height;
    await tester.pumpWidget(
      _host(
        AcmeTheme(
          input: Input.touch,
          child: Defaults(
            value: const ComponentDefaults(
              button: ButtonDefaults(size: ControlSize.lg),
            ),
            child: Defaults(
              value: const ComponentDefaults(
                button: ButtonDefaults(variant: ButtonVariant.primary),
              ),
              child: Column(
                children: [
                  Button(label: 'Defaulted', onPressed: () {}),
                  Button(
                    label: 'Given',
                    onPressed: () {},
                    size: ControlSize.sm,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    expect(height('Defaulted'), touch.controlLg);
    // A small button still takes the smallest area a finger can press.
    expect(height('Given'), math.max(touch.controlSm, touch.targetMin));
    final defaults = Defaults.of(tester.element(find.text('Defaulted')));
    expect(defaults.button.size, ControlSize.lg);
    expect(defaults.button.variant, ButtonVariant.primary);
  });

  test('every enumerated option of a Flutter component can be given a '
      'default', () {
    // Tests run in the package's directory, two below the one design/ is in.
    final contract = jsonDecode(
      File('../../design/components.json').readAsStringSync(),
    ) as Map<String, Object?>;
    final expected = <String, List<String>>{};
    for (final component in contract['components']! as List<Object?>) {
      component as Map<String, Object?>;
      final clients = component['clients']! as Map<String, Object?>;
      if (!clients.containsKey('dart-flutter')) continue;
      final options = component['options']! as Map<String, Object?>;
      final listed = [
        for (final option in _enumerated)
          if (options[option] is List) option,
      ]..sort();
      if (listed.isNotEmpty) expected[component['name']! as String] = listed;
    }

    // Dart has no reflection under Flutter, so the classes are read from their source: one
    // `<Component>Defaults` per component, and one nullable field per option.
    final source = File('lib/src/defaults.dart').readAsStringSync();
    final actual = <String, List<String>>{};
    for (final match in RegExp(
      r'final class (\w+)Defaults \{(.*?)\n\}',
      dotAll: true,
    ).allMatches(source)) {
      if (match[1] == 'Component') continue;
      actual[match[1]!] = [
        for (final field in RegExp(r'final \w+\? (\w+);').allMatches(match[2]!))
          field[1]!,
      ]..sort();
    }
    final components = source.substring(
      source.indexOf('final class ComponentDefaults {'),
      source.indexOf('ComponentDefaults merge('),
    );
    final fields = RegExp(r'final (\w+)Defaults \w+;')
        .allMatches(components)
        .map((match) => match[1])
        .toSet();
    expect(fields, actual.keys.toSet());
    expect(
      Map.fromEntries(
        actual.entries.toList()..sort((a, b) => a.key.compareTo(b.key)),
      ),
      Map.fromEntries(
        expected.entries.toList()..sort((a, b) => a.key.compareTo(b.key)),
      ),
    );
  });
  test('the built-in labels are the contract\'s, with its defaults', () {
    final contract = jsonDecode(
      File('../../design/components.json').readAsStringSync(),
    ) as Map<String, Object?>;
    final labels = contract['labels']! as Map<String, Object?>;
    expect(BuiltInLabels.english.toMap(), {
      for (final MapEntry(:key, :value) in labels.entries)
        if (value is Map<String, Object?>) key: value['default']! as String,
    });
  });

  test('the contract lists the labels in alphabetical order', () {
    final contract = jsonDecode(
      File('../../design/components.json').readAsStringSync(),
    ) as Map<String, Object?>;
    final labels = contract['labels']! as Map<String, Object?>;
    final keys = [
      for (final key in labels.keys)
        if (!key.startsWith(r'$')) key,
    ];
    // Sorted, two changes that each add a label add it in different places, not both at the end.
    expect(
      keys,
      [...keys]..sort(),
      reason: 'keep the keys of `labels` in design/components.json in alphabetical order',
    );
  });

  testWidgets('a component names its parts with the closest Labels', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(
      _host(
        AcmeTheme(
          child: Labels(
            value: const ComponentLabels(dismiss: '닫기', back: '뒤로'),
            child: Column(
              children: [
                Labels(
                  value: const ComponentLabels(dismiss: '숨기기'),
                  child: Banner(message: 'Nested', onDismiss: () {}),
                ),
                Banner(message: 'Saved', onDismiss: () {}),
                Banner(message: 'Own', onDismiss: () {}, dismissLabel: 'Own'),
                TopBar(title: 'Title', onBack: () {}),
              ],
            ),
          ),
        ),
      ),
    );
    // A banner's dismiss button is an IconButton named by its label.
    expect(
      [
        for (final button in tester.widgetList<IconButton>(
          find.byType(IconButton),
        ))
          button.label,
      ],
      ['숨기기', '닫기', 'Own'],
    );
    expect(find.bySemanticsLabel(RegExp('뒤로')), findsOneWidget);
    handle.dispose();
  });

  test('a theme\'s families are those before the platform\'s UI font', () {
    expect(nativeFamilies(['Georgia', 'serif']), ['Georgia']);
    expect(
      nativeFamilies([
        'Pretendard Variable',
        'Pretendard',
        '-apple-system',
        'Roboto',
        'sans-serif',
      ]),
      ['Pretendard Variable', 'Pretendard'],
    );
    expect(nativeFamilies(['system-ui', 'Inter']), isEmpty);
  });

  test('text takes the app\'s family, or else the theme\'s', () {
    const theme = AcmeThemeData(
      brightness: Brightness.light,
      input: Input.touch,
    );
    final role = theme.text(theme.typography.body, const Color(0xff000000));
    expect(role.fontFamily, 'Pretendard Variable');
    expect(role.fontFamilyFallback, ['Pretendard']);
    const bundled = AcmeThemeData(
      brightness: Brightness.light,
      input: Input.touch,
      fontFamily: 'Inter',
    );
    final own = bundled.text(bundled.typography.body, const Color(0xff000000));
    expect(own.fontFamily, 'Inter');
    expect(own.fontFamilyFallback, isNull);
  });

  testWidgets(
    'density scopes compact sizes and nested comfortable restores them',
    (tester) async {
      late AcmeThemeData outer, inner;
      await tester.pumpWidget(
        _host(
          AcmeTheme(
            input: Input.pointer,
            density: Density.compact,
            child: Builder(
              builder: (context) {
                outer = AcmeTheme.of(context);
                return AcmeTheme(
                  density: Density.comfortable,
                  child: Builder(
                    builder: (context) {
                      inner = AcmeTheme.of(context);
                      return const SizedBox();
                    },
                  ),
                );
              },
            ),
          ),
        ),
      );
      expect(outer.density, Density.compact);
      expect(outer.sizes.controlMd, 30);
      expect(outer.sizes, same(defaultTheme.pointerCompact));

      expect(inner.density, Density.comfortable);
      expect(inner.sizes.controlMd, 36);
      expect(inner.sizes, same(defaultTheme.pointer));
    },
  );

  testWidgets(
    'motion preference resolves reduced motion tokens and preserves semantic timers',
    (tester) async {
      late AcmeThemeData reduced, standard;
      await tester.pumpWidget(
        _host(
          AcmeTheme(
            motion: MotionPreference.reduced,
            child: Builder(
              builder: (context) {
                reduced = AcmeTheme.of(context);
                return AcmeTheme(
                  motion: MotionPreference.standard,
                  child: Builder(
                    builder: (context) {
                      standard = AcmeTheme.of(context);
                      return const SizedBox();
                    },
                  ),
                );
              },
            ),
          ),
        ),
      );
      expect(reduced.reducedMotion, isTrue);
      expect(reduced.motion.durationFast, Duration.zero);
      expect(reduced.motion.durationNormal, Duration.zero);
      expect(reduced.motion.pressScale, 1.0);
      expect(reduced.motion.durationToast, defaultTheme.motion.durationToast);

      expect(standard.reducedMotion, isFalse);
      expect(standard.motion.durationFast, defaultTheme.motion.durationFast);
    },
  );
}
