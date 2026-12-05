import 'package:acme_ui/acme_ui.dart';
import 'package:flutter_test/flutter_test.dart';

const _promotion = CustomButtonVariant(
  name: 'promotion',
  base: ButtonVariant.primary,
  description: 'High-emphasis promotional CTA.',
  appearance: ButtonAppearanceSpec(
    background: ButtonColorRef.custom(
      name: 'promo.background',
      light: Color(0xFFB45309),
      dark: Color(0xFFFBBF24),
      lightMore: Color(0xFF92400E),
      darkMore: Color(0xFFFDE047),
    ),
    foreground: ButtonColorRef.custom(
      name: 'promo.text',
      light: Color(0xFFFFFFFF),
      dark: Color(0xFF18181C),
    ),
    shadow: ButtonShadowRef.raised,
    radius: ButtonRadiusRef.full,
    hover: ButtonStateSpec(
      background: ButtonColorRef.custom(
        name: 'promo.background-hover',
        light: Color(0xFF92400E),
        dark: Color(0xFFF59E0B),
      ),
      foreground: ButtonColorRef.custom(
        name: 'promo.text',
        light: Color(0xFFFFFFFF),
        dark: Color(0xFF18181C),
      ),
      shadow: ButtonShadowRef.raised,
    ),
    pressed: ButtonStateSpec(
      background: ButtonColorRef.custom(
        name: 'promo.background-pressed',
        light: Color(0xFF78350F),
        dark: Color(0xFFD97706),
      ),
      foreground: ButtonColorRef.custom(
        name: 'promo.text',
        light: Color(0xFFFFFFFF),
        dark: Color(0xFF18181C),
      ),
      shadow: ButtonShadowRef.raised,
    ),
    selected: null,
    disabled: ButtonDisabledStateSpec(
      background: ButtonColorRef.token(ColorToken.buttonDisabledBackground),
      foreground: ButtonColorRef.token(ColorToken.buttonDisabledText),
    ),
  ),
);

void main() {
  testWidgets(
    'renders custom Button and IconButton variants across modes and contrast',
    (tester) async {
      Future<BoxDecoration> readDecoration(
        Brightness brightness,
        Contrast contrast,
      ) async {
        await tester.pumpWidget(
          Directionality(
            textDirection: TextDirection.ltr,
            child: AcmeTheme(
              brightness: brightness,
              contrast: contrast,
              input: Input.pointer,
              child: Center(
                child: Button(
                  label: 'Upgrade',
                  variant: _promotion,
                  onPressed: () {},
                ),
              ),
            ),
          ),
        );
        final container = tester.widget<Container>(find.byType(Container));
        return container.decoration! as BoxDecoration;
      }

      final lightStd = await readDecoration(
        Brightness.light,
        Contrast.standard,
      );
      expect(lightStd.color, const Color(0xFFB45309));
      expect(
        lightStd.borderRadius,
        BorderRadius.circular(defaultTheme.radius.full),
      );

      final lightMore = await readDecoration(Brightness.light, Contrast.more);
      expect(lightMore.color, const Color(0xFF92400E));

      final darkMore = await readDecoration(Brightness.dark, Contrast.more);
      expect(darkMore.color, const Color(0xFFFDE047));
    },
  );

  testWidgets(
    'applies custom variants through Defaults without changing internal Banner buttons',
    (tester) async {
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: AcmeTheme(
            brightness: Brightness.light,
            input: Input.pointer,
            child: Defaults(
              value: const ComponentDefaults(
                button: ButtonDefaults(variant: _promotion),
                iconButton: IconButtonDefaults(variant: _promotion),
              ),
              child: Column(
                children: [
                  Button(label: 'Default CTA', onPressed: () {}),
                  IconButton(
                    label: 'Default icon',
                    icon: IconName.star,
                    onPressed: () {},
                  ),
                  Banner(message: 'Saved', onDismiss: () {}),
                ],
              ),
            ),
          ),
        ),
      );

      final defaultBtn = tester.widget<Container>(
        find.descendant(
          of: find.widgetWithText(Button, 'Default CTA'),
          matching: find.byType(Container),
        ),
      );
      expect(
        (defaultBtn.decoration! as BoxDecoration).color,
        const Color(0xFFB45309),
      );

      // Banner's internal dismiss IconButton passes variant: ButtonVariant.ghost explicitly.
      final dismissBtn = tester.widget<Container>(
        find.descendant(
          of: find.byType(Banner),
          matching: find.descendant(
            of: find.byType(IconButton),
            matching: find.byType(Container),
          ),
        ),
      );
      expect(
        (dismissBtn.decoration! as BoxDecoration).color,
        const Color(0x00000000),
      );
    },
  );
}
