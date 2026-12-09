package acme.ui

import acme.tokens.ColorToken
import acme.tokens.Contrast
import acme.tokens.DefaultTheme
import acme.tokens.Mode
import androidx.compose.ui.graphics.Color
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class ButtonVariantsTest {
    private val promotion = CustomButtonVariant(
        name = "promotion",
        base = ButtonVariant.Primary,
        appearance = ButtonAppearanceSpec(
            background = ButtonColorRef.Custom(
                name = "promo.background",
                light = Color(0xFFB45309),
                dark = Color(0xFFFBBF24),
                lightMore = Color(0xFF92400E),
                darkMore = Color(0xFFFDE047),
            ),
            foreground = ButtonColorRef.Custom(
                name = "promo.text",
                light = Color(0xFFFFFFFF),
                dark = Color(0xFF18181C),
            ),
            shadow = ButtonShadowRef.Raised,
            radius = ButtonRadiusRef.Full,
            hover = ButtonStateSpec(
                background = ButtonColorRef.Custom(
                    name = "promo.background-hover",
                    light = Color(0xFF92400E),
                    dark = Color(0xFFF59E0B),
                ),
                foreground = ButtonColorRef.Custom(
                    name = "promo.text",
                    light = Color(0xFFFFFFFF),
                    dark = Color(0xFF18181C),
                ),
                shadow = ButtonShadowRef.Raised,
            ),
            pressed = ButtonStateSpec(
                background = ButtonColorRef.Custom(
                    name = "promo.background-pressed",
                    light = Color(0xFF78350F),
                    dark = Color(0xFFD97706),
                ),
                foreground = ButtonColorRef.Custom(
                    name = "promo.text",
                    light = Color(0xFFFFFFFF),
                    dark = Color(0xFF18181C),
                ),
                shadow = ButtonShadowRef.Raised,
            ),
            selected = null,
            disabled = ButtonDisabledStateSpec(
                background = ButtonColorRef.Token(ColorToken.ButtonDisabledBackground),
                foreground = ButtonColorRef.Token(ColorToken.ButtonDisabledText),
            ),
        ),
    )

    @Test
    fun resolvesCustomVariantAcrossModesAndContrast() {
        val lightStd = resolveButtonAppearance(
            promotion,
            DefaultTheme,
            DefaultTheme.light,
            DefaultTheme.pointer,
            Mode.Light,
            Contrast.Standard,
        )
        assertEquals(Color(0xFFB45309), lightStd.background)
        assertEquals(Color(0xFFFFFFFF), lightStd.foreground)
        assertEquals(DefaultTheme.shadow.raised, lightStd.shadow)
        assertEquals(DefaultTheme.radius.full, lightStd.radius)
        assertNull(lightStd.selected)

        val lightMore = resolveButtonAppearance(
            promotion,
            DefaultTheme,
            DefaultTheme.lightMore,
            DefaultTheme.pointer,
            Mode.Light,
            Contrast.More,
        )
        assertEquals(Color(0xFF92400E), lightMore.background)

        val darkMore = resolveButtonAppearance(
            promotion,
            DefaultTheme,
            DefaultTheme.darkMore,
            DefaultTheme.touch,
            Mode.Dark,
            Contrast.More,
        )
        assertEquals(Color(0xFFFDE047), darkMore.background)
        assertEquals(Color(0xFF18181C), darkMore.foreground)
    }

    @Test
    fun defaultsMergePreservesAndOverridesCustomVariants() {
        val outer = ComponentDefaults(button = ButtonDefaults(variant = promotion, size = ControlSize.Lg))
        val keepVariant = outer.with(ComponentDefaults(button = ButtonDefaults(size = ControlSize.Sm)))
        assertEquals(promotion, keepVariant.button.variant)
        assertEquals(ControlSize.Sm, keepVariant.button.size)

        val overrideToBuiltIn = outer.with(ComponentDefaults(button = ButtonDefaults(variant = ButtonVariant.Primary)))
        assertEquals(ButtonVariant.Primary, overrideToBuiltIn.button.variant)
    }

    @Test
    fun customBadgeAndBannerTonesResolveAcrossModesAndDefaults() {
        val beta = CustomBadgeTone(
            name = "beta",
            base = BadgeTone.Accent,
            appearance = BadgeAppearanceSpec(
                background = ButtonColorRef.Custom("beta.background", Color(0xFFEEF2FF), Color(0xFF312E81), Color(0xFFE0E7FF), Color(0xFF1E1B4B)),
                foreground = ButtonColorRef.Custom("beta.text", Color(0xFF3730A3), Color(0xFFE0E7FF), Color(0xFF312E81), Color(0xFFEEF2FF)),
            ),
        )
        val announcement = CustomBannerTone(
            name = "announcement",
            base = BannerTone.Warning,
            appearance = BannerAppearanceSpec(
                background = ButtonColorRef.Custom("announce.background", Color(0xFFEFF6FF), Color(0xFF172554), Color(0xFFDBEAFE), Color(0xFF0F172A)),
                foreground = ButtonColorRef.Custom("announce.text", Color(0xFF1E3A8A), Color(0xFFDBEAFE), Color(0xFF1E3A8A), Color(0xFFEFF6FF)),
                accent = ButtonColorRef.Custom("announce.accent", Color(0xFF1D4ED8), Color(0xFF93C5FD), Color(0xFF1E40AF), Color(0xFFBFDBFE)),
            ),
        )
        val badgeLight = resolveBadgeAppearance(beta, DefaultTheme, DefaultTheme.light, Mode.Light, Contrast.Standard)
        assertEquals(Color(0xFFEEF2FF), badgeLight.background)
        assertEquals(Color(0xFF3730A3), badgeLight.foreground)

        val bannerDark = resolveBannerAppearance(announcement, DefaultTheme, DefaultTheme.dark, Mode.Dark, Contrast.Standard)
        assertEquals(BannerTone.Warning, bannerDark.base)
        assertEquals(Color(0xFF172554), bannerDark.background)
        assertEquals(Color(0xFF93C5FD), bannerDark.accent)

        val defaults = ComponentDefaults(badge = BadgeDefaults(tone = beta), banner = BannerDefaults(tone = announcement))
        assertEquals(beta, defaults.badge.tone)
        assertEquals(announcement, defaults.banner.tone)
    }

    @Test
    fun customTextVariantResolvesAndMergesDefaults() {
        val eyebrow = CustomTextVariant(
            name = "eyebrow",
            base = TextVariant.Footnote,
            appearance = TextAppearanceSpec(
                fontFamily = TextFontFamilyRef.Mono,
                fontSize = TextFontSizeRef.Xs,
                fontWeight = TextFontWeightRef.Semibold,
                lineHeight = TextLineHeightRef.Snug,
                letterSpacing = 0.8f,
                color = TextColorRef.Color(ButtonColorRef.Token(ColorToken.TextAccent)),
            ),
        )
        val resolved = resolveTextAppearance(eyebrow, DefaultTheme, DefaultTheme.light, Mode.Light, Contrast.Standard)
        assertEquals(DefaultTheme.font.sizeXs, resolved.style.fontSize)
        assertEquals(DefaultTheme.font.weightSemibold, resolved.style.fontWeight)
        assertEquals(DefaultTheme.light.textAccent, resolved.color)

        val defaults = ComponentDefaults(text = TextDefaults(style = eyebrow))
        assertEquals(eyebrow, defaults.text.customVariant)
    }

    @Test
    fun customCardAndChipVariantsResolveAndMergeDefaults() {
        val featured = CustomCardVariant(
            name = "featured",
            base = CardVariant.Standard,
            appearance = CardAppearanceSpec(
                background = ButtonColorRef.Custom("surface-card.bg", Color(0xFFF8FAFC), Color(0xFF1E1B2E), Color(0xFFF8FAFC), Color(0xFF1E1B2E)),
                borderColor = ButtonColorRef.Token(ColorToken.BorderDefault),
                borderWidth = ButtonBorderWidthRef.Thin,
                shadow = ButtonShadowRef.Raised,
                radius = ButtonRadiusRef.Xl,
                hover = CardStateSpec(background = ButtonColorRef.Token(ColorToken.CardBackgroundHover)),
                pressed = CardStateSpec(background = ButtonColorRef.Token(ColorToken.CardBackgroundPressed)),
                selected = CardStateSpec(
                    background = ButtonColorRef.Token(ColorToken.BackgroundSurface),
                    borderColor = ButtonColorRef.Token(ColorToken.CardBorderSelected),
                    shadow = ButtonShadowRef.Raised,
                ),
            ),
        )
        val accentChip = CustomChipVariant(
            name = "filter-accent",
            base = ChipVariant.Standard,
            appearance = ChipAppearanceSpec(
                background = ButtonColorRef.Custom("surface-chip.bg", Color(0xFFEEF2FF), Color(0xFF1E1B4B), Color(0xFFEEF2FF), Color(0xFF1E1B4B)),
                foreground = ButtonColorRef.Custom("surface-chip.text", Color(0xFF312E81), Color(0xFFE0E7FF), Color(0xFF312E81), Color(0xFFE0E7FF)),
                radius = ButtonRadiusRef.Md,
                hover = ChipStateSpec(
                    background = ButtonColorRef.Token(ColorToken.ChipBackgroundHover),
                    foreground = ButtonColorRef.Token(ColorToken.ChipText),
                ),
                pressed = ChipStateSpec(
                    background = ButtonColorRef.Token(ColorToken.ChipBackgroundPressed),
                    foreground = ButtonColorRef.Token(ColorToken.ChipText),
                ),
                selected = ChipSelectedStateSpec(
                    background = ButtonColorRef.Token(ColorToken.ChipSelectedBackground),
                    backgroundHover = ButtonColorRef.Token(ColorToken.ChipSelectedBackgroundHover),
                    backgroundPressed = ButtonColorRef.Token(ColorToken.ChipSelectedBackgroundPressed),
                    foreground = ButtonColorRef.Token(ColorToken.ChipSelectedText),
                    borderColor = ButtonColorRef.Token(ColorToken.ChipSelectedBorder),
                ),
                disabled = ChipDisabledStateSpec(
                    background = ButtonColorRef.Token(ColorToken.ChipDisabledBackground),
                    foreground = ButtonColorRef.Token(ColorToken.ChipDisabledText),
                ),
            ),
        )

        val cardDark = resolveCardAppearance(featured, DefaultTheme, DefaultTheme.dark, Mode.Dark, Contrast.Standard)
        assertEquals(Color(0xFF1E1B2E), cardDark.background)
        assertEquals(DefaultTheme.radius.xl, cardDark.radius)
        assertEquals(DefaultTheme.shadow.raised, cardDark.shadow)

        val chipLight = resolveChipAppearance(accentChip, DefaultTheme, DefaultTheme.light, Mode.Light, Contrast.Standard)
        assertEquals(Color(0xFFEEF2FF), chipLight.background)
        assertEquals(Color(0xFF312E81), chipLight.foreground)
        assertEquals(DefaultTheme.radius.md, chipLight.radius)

        val defaults = ComponentDefaults(
            card = CardDefaults(variant = featured),
            chip = ChipDefaults(variant = accentChip),
        )
        assertEquals(featured, defaults.card.variant)
        assertEquals(accentChip, defaults.chip.variant)
    }
}
