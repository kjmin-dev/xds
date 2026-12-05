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
}
