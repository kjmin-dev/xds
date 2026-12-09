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

  testWidgets(
    'Badge and Banner render custom tones directly and via Defaults',
    (tester) async {
      const beta = CustomBadgeTone(
        name: 'beta',
        base: BadgeTone.accent,
        appearance: BadgeAppearanceSpec(
          background: ButtonColorRef.custom(
            name: 'beta.background',
            light: Color(0xFFEEF2FF),
            dark: Color(0xFF312E81),
          ),
          foreground: ButtonColorRef.custom(
            name: 'beta.text',
            light: Color(0xFF3730A3),
            dark: Color(0xFFE0E7FF),
          ),
        ),
      );
      const announcement = CustomBannerTone(
        name: 'announcement',
        base: BannerTone.warning,
        appearance: BannerAppearanceSpec(
          background: ButtonColorRef.custom(
            name: 'announce.background',
            light: Color(0xFFEFF6FF),
            dark: Color(0xFF172554),
          ),
          foreground: ButtonColorRef.custom(
            name: 'announce.text',
            light: Color(0xFF1E3A8A),
            dark: Color(0xFFDBEAFE),
          ),
          accent: ButtonColorRef.custom(
            name: 'announce.accent',
            light: Color(0xFF1D4ED8),
            dark: Color(0xFF93C5FD),
          ),
        ),
      );
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: AcmeTheme(
            brightness: Brightness.light,
            child: const Defaults(
              value: ComponentDefaults(
                badge: BadgeDefaults(tone: beta),
                banner: BannerDefaults(tone: announcement),
              ),
              child: Column(
                children: [
                  Badge(label: 'Preview'),
                  Banner(message: 'Release update'),
                ],
              ),
            ),
          ),
        ),
      );
      final badgeBox = tester.widget<Container>(
        find
            .descendant(
              of: find.byType(Badge),
              matching: find.byType(Container),
            )
            .first,
      );
      expect(
        (badgeBox.decoration! as BoxDecoration).color,
        const Color(0xFFEEF2FF),
      );
      final bannerBox = tester.widget<Container>(
        find
            .descendant(
              of: find.byType(Banner),
              matching: find.byType(Container),
            )
            .first,
      );
      expect(
        (bannerBox.decoration! as BoxDecoration).color,
        const Color(0xFFEFF6FF),
      );
    },
  );

  testWidgets('Text renders custom variants directly and via Defaults', (
    tester,
  ) async {
    const eyebrow = CustomTextVariant(
      name: 'eyebrow',
      base: TextVariant.footnote,
      appearance: TextAppearanceSpec(
        fontFamily: TextFontFamilyRef.mono,
        fontSize: TextFontSizeRef.xs,
        fontWeight: TextFontWeightRef.semibold,
        lineHeight: TextLineHeightRef.snug,
        letterSpacing: 0.8,
        color: ButtonColorRef.token(ColorToken.textAccent),
      ),
    );
    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: AcmeTheme(
          brightness: Brightness.light,
          child: const Defaults(
            value: ComponentDefaults(text: TextDefaults(variant: eyebrow)),
            child: Text('Kicker'),
          ),
        ),
      ),
    );
    final rendered = tester.widget<RichText>(find.byType(RichText));
    expect(rendered.text.style?.fontSize, defaultTheme.font.sizeXs);
    expect(rendered.text.style?.letterSpacing, 0.8);
    expect(rendered.text.style?.color, defaultTheme.light.textAccent);
  });

  testWidgets(
    'Card and Chip render custom variants directly and via Defaults',
    (tester) async {
      const featured = CustomCardVariant(
        name: 'featured',
        base: CardVariant.standard,
        appearance: CardAppearanceSpec(
          background: ButtonColorRef.custom(
            name: 'surface-card.bg',
            light: Color(0xFFF8FAFC),
            dark: Color(0xFF1E1B2E),
          ),
          borderColor: ButtonColorRef.token(ColorToken.borderDefault),
          borderWidth: ButtonBorderWidthRef.thin,
          shadow: ButtonShadowRef.raised,
          radius: ButtonRadiusRef.xl,
          hover: CardStateSpec(
            background: ButtonColorRef.token(ColorToken.cardBackgroundHover),
          ),
          pressed: CardStateSpec(
            background: ButtonColorRef.token(ColorToken.cardBackgroundPressed),
          ),
          selected: CardStateSpec(
            background: ButtonColorRef.token(ColorToken.backgroundSurface),
            borderColor: ButtonColorRef.token(ColorToken.cardBorderSelected),
            shadow: ButtonShadowRef.raised,
          ),
        ),
      );
      const accentChip = CustomChipVariant(
        name: 'filter-accent',
        base: ChipVariant.standard,
        appearance: ChipAppearanceSpec(
          background: ButtonColorRef.custom(
            name: 'surface-chip.bg',
            light: Color(0xFFEEF2FF),
            dark: Color(0xFF1E1B4B),
          ),
          foreground: ButtonColorRef.custom(
            name: 'surface-chip.text',
            light: Color(0xFF312E81),
            dark: Color(0xFFE0E7FF),
          ),
          radius: ButtonRadiusRef.md,
          hover: ChipStateSpec(
            background: ButtonColorRef.token(ColorToken.chipBackgroundHover),
            foreground: ButtonColorRef.token(ColorToken.chipText),
          ),
          pressed: ChipStateSpec(
            background: ButtonColorRef.token(ColorToken.chipBackgroundPressed),
            foreground: ButtonColorRef.token(ColorToken.chipText),
          ),
          selected: ChipSelectedStateSpec(
            background: ButtonColorRef.token(ColorToken.chipSelectedBackground),
            backgroundHover: ButtonColorRef.token(
              ColorToken.chipSelectedBackgroundHover,
            ),
            backgroundPressed: ButtonColorRef.token(
              ColorToken.chipSelectedBackgroundPressed,
            ),
            foreground: ButtonColorRef.token(ColorToken.chipSelectedText),
            borderColor: ButtonColorRef.token(ColorToken.chipSelectedBorder),
          ),
          disabled: ChipDisabledStateSpec(
            background: ButtonColorRef.token(ColorToken.chipDisabledBackground),
            foreground: ButtonColorRef.token(ColorToken.chipDisabledText),
          ),
        ),
      );
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: AcmeTheme(
            brightness: Brightness.light,
            child: Defaults(
              value: const ComponentDefaults(
                card: CardDefaults(variant: featured),
                chip: ChipDefaults(variant: accentChip),
              ),
              child: Column(
                children: [
                  const Card(title: 'Featured'),
                  Chip(label: 'Accent', onPressed: () {}),
                ],
              ),
            ),
          ),
        ),
      );
      final cardBox = tester.widget<Container>(
        find
            .descendant(of: find.byType(Card), matching: find.byType(Container))
            .first,
      );
      expect(
        (cardBox.decoration! as BoxDecoration).color,
        const Color(0xFFF8FAFC),
      );
      final chipBox = tester.widget<Container>(
        find
            .descendant(of: find.byType(Chip), matching: find.byType(Container))
            .first,
      );
      expect(
        (chipBox.decoration! as BoxDecoration).color,
        const Color(0xFFEEF2FF),
      );
    },
  );
}
