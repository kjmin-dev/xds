package acme.ui

import acme.tokens.ColorToken
import acme.tokens.Colors
import acme.tokens.Contrast
import acme.tokens.Mode
import acme.tokens.ShadowToken
import acme.tokens.Sizes
import acme.tokens.Theme
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Either a built-in [ButtonVariant] or a project-defined [CustomButtonVariant] exported by
 * `xds export-variants --format compose`.
 */
sealed interface ButtonVariantStyle {
    val name: String
}

/** A token-driven color reference for a [ButtonAppearanceSpec]. */
@Immutable
sealed interface ButtonColorRef {
    data object Transparent : ButtonColorRef

    data object None : ButtonColorRef

    @Immutable
    data class Token(val token: ColorToken) : ButtonColorRef

    @Immutable
    data class Custom(
        val name: String,
        val light: Color,
        val dark: Color,
        val lightMore: Color = light,
        val darkMore: Color = dark,
    ) : ButtonColorRef
}

enum class ButtonBorderWidthRef { None, Thin, Thick }

enum class ButtonShadowRef { None, Subtle, Raised, Overlay }

enum class ButtonRadiusRef { Inherit, Sm, Md, Lg, Xl, Full }

@Immutable
data class ButtonStateSpec(
    val background: ButtonColorRef,
    val foreground: ButtonColorRef,
    val borderColor: ButtonColorRef = ButtonColorRef.None,
    val shadow: ButtonShadowRef = ButtonShadowRef.None,
)

@Immutable
data class ButtonSelectedStateSpec(
    val background: ButtonColorRef,
    val backgroundHover: ButtonColorRef = background,
    val backgroundPressed: ButtonColorRef = background,
    val foreground: ButtonColorRef,
    val borderColor: ButtonColorRef = ButtonColorRef.None,
    val shadow: ButtonShadowRef = ButtonShadowRef.None,
    val fillIcon: Boolean = true,
)

@Immutable
data class ButtonDisabledStateSpec(
    val background: ButtonColorRef,
    val foreground: ButtonColorRef,
    val borderColor: ButtonColorRef = ButtonColorRef.None,
)

@Immutable
data class ButtonAppearanceSpec(
    val background: ButtonColorRef,
    val foreground: ButtonColorRef,
    val borderColor: ButtonColorRef = ButtonColorRef.None,
    val borderWidth: ButtonBorderWidthRef = ButtonBorderWidthRef.None,
    val shadow: ButtonShadowRef = ButtonShadowRef.None,
    val radius: ButtonRadiusRef = ButtonRadiusRef.Inherit,
    val hover: ButtonStateSpec,
    val pressed: ButtonStateSpec,
    val selected: ButtonSelectedStateSpec? = null,
    val disabled: ButtonDisabledStateSpec,
    val reserveBorderWhenSelectable: Boolean = false,
)

/**
 * A validated, project-defined visual variant for [Button] and [IconButton], typically generated
 * by `xds export-variants --format compose`.
 */
@Immutable
data class CustomButtonVariant(
    override val name: String,
    val base: ButtonVariant,
    val appearance: ButtonAppearanceSpec,
    val description: String? = null,
) : ButtonVariantStyle

internal class ResolvedButtonState(
    val background: Color,
    val foreground: Color,
    val borderColor: Color?,
    val shadow: ShadowToken?,
)

internal class ResolvedButtonSelected(
    val background: Color,
    val backgroundHover: Color,
    val backgroundPressed: Color,
    val foreground: Color,
    val borderColor: Color?,
    val shadow: ShadowToken?,
    val fillIcon: Boolean,
)

internal class ResolvedButtonAppearance(
    val background: Color,
    val foreground: Color,
    val borderColor: Color?,
    val borderWidth: Dp,
    val shadow: ShadowToken?,
    val radius: Dp,
    val hover: ResolvedButtonState,
    val pressed: ResolvedButtonState,
    val selected: ResolvedButtonSelected?,
    val disabledBackground: Color,
    val disabledForeground: Color,
    val disabledBorderColor: Color?,
)

private fun resolveColor(
    ref: ButtonColorRef,
    colors: Colors,
    mode: Mode,
    contrast: Contrast,
): Color? = when (ref) {
    ButtonColorRef.None -> null
    ButtonColorRef.Transparent -> Color.Transparent
    is ButtonColorRef.Token -> colors.color(ref.token)
    is ButtonColorRef.Custom -> when {
        contrast == Contrast.More && mode == Mode.Dark -> ref.darkMore
        contrast == Contrast.More -> ref.lightMore
        mode == Mode.Dark -> ref.dark
        else -> ref.light
    }
}

private fun resolveFill(
    ref: ButtonColorRef,
    colors: Colors,
    mode: Mode,
    contrast: Contrast,
): Color = resolveColor(ref, colors, mode, contrast) ?: Color.Transparent

private fun resolveShadow(ref: ButtonShadowRef, theme: Theme): ShadowToken? = when (ref) {
    ButtonShadowRef.None -> null
    ButtonShadowRef.Subtle -> theme.shadow.subtle
    ButtonShadowRef.Raised -> theme.shadow.raised
    ButtonShadowRef.Overlay -> theme.shadow.overlay
}

private fun resolveBorderWidth(ref: ButtonBorderWidthRef, theme: Theme): Dp = when (ref) {
    ButtonBorderWidthRef.None -> 0.dp
    ButtonBorderWidthRef.Thin -> theme.border.widthThin
    ButtonBorderWidthRef.Thick -> theme.border.widthThick
}

private fun resolveRadius(ref: ButtonRadiusRef, theme: Theme, sizes: Sizes): Dp = when (ref) {
    ButtonRadiusRef.Inherit -> sizes.buttonRadius
    ButtonRadiusRef.Sm -> theme.radius.sm
    ButtonRadiusRef.Md -> theme.radius.md
    ButtonRadiusRef.Lg -> theme.radius.lg
    ButtonRadiusRef.Xl -> theme.radius.xl
    ButtonRadiusRef.Full -> theme.radius.full
}

internal fun resolveButtonAppearance(
    variant: ButtonVariantStyle,
    theme: Theme,
    colors: Colors,
    sizes: Sizes,
    mode: Mode,
    contrast: Contrast,
): ResolvedButtonAppearance = when (variant) {
    is CustomButtonVariant -> {
        val a = variant.appearance
        ResolvedButtonAppearance(
            background = resolveFill(a.background, colors, mode, contrast),
            foreground = resolveFill(a.foreground, colors, mode, contrast),
            borderColor = resolveColor(a.borderColor, colors, mode, contrast),
            borderWidth = resolveBorderWidth(a.borderWidth, theme),
            shadow = resolveShadow(a.shadow, theme),
            radius = resolveRadius(a.radius, theme, sizes),
            hover = ResolvedButtonState(
                background = resolveFill(a.hover.background, colors, mode, contrast),
                foreground = resolveFill(a.hover.foreground, colors, mode, contrast),
                borderColor = resolveColor(a.hover.borderColor, colors, mode, contrast),
                shadow = resolveShadow(a.hover.shadow, theme),
            ),
            pressed = ResolvedButtonState(
                background = resolveFill(a.pressed.background, colors, mode, contrast),
                foreground = resolveFill(a.pressed.foreground, colors, mode, contrast),
                borderColor = resolveColor(a.pressed.borderColor, colors, mode, contrast),
                shadow = resolveShadow(a.pressed.shadow, theme),
            ),
            selected = a.selected?.let { sel ->
                ResolvedButtonSelected(
                    background = resolveFill(sel.background, colors, mode, contrast),
                    backgroundHover = resolveFill(sel.backgroundHover, colors, mode, contrast),
                    backgroundPressed = resolveFill(sel.backgroundPressed, colors, mode, contrast),
                    foreground = resolveFill(sel.foreground, colors, mode, contrast),
                    borderColor = resolveColor(sel.borderColor, colors, mode, contrast),
                    shadow = resolveShadow(sel.shadow, theme),
                    fillIcon = sel.fillIcon,
                )
            },
            disabledBackground = resolveFill(a.disabled.background, colors, mode, contrast),
            disabledForeground = resolveFill(a.disabled.foreground, colors, mode, contrast),
            disabledBorderColor = resolveColor(a.disabled.borderColor, colors, mode, contrast),
        )
    }
    ButtonVariant.Primary -> ResolvedButtonAppearance(
        background = colors.buttonPrimaryBackground,
        foreground = colors.buttonPrimaryText,
        borderColor = null,
        borderWidth = 0.dp,
        shadow = theme.shadow.subtle,
        radius = sizes.buttonRadius,
        hover = ResolvedButtonState(
            background = colors.buttonPrimaryBackgroundHover,
            foreground = colors.buttonPrimaryText,
            borderColor = null,
            shadow = theme.shadow.subtle,
        ),
        pressed = ResolvedButtonState(
            background = colors.buttonPrimaryBackgroundPressed,
            foreground = colors.buttonPrimaryText,
            borderColor = null,
            shadow = theme.shadow.subtle,
        ),
        selected = null,
        disabledBackground = colors.buttonDisabledBackground,
        disabledForeground = colors.buttonDisabledText,
        disabledBorderColor = null,
    )
    ButtonVariant.Secondary -> ResolvedButtonAppearance(
        background = colors.buttonSecondaryBackground,
        foreground = colors.buttonSecondaryText,
        borderColor = colors.buttonSecondaryBorder,
        borderWidth = theme.border.widthThin,
        shadow = theme.shadow.subtle,
        radius = sizes.buttonRadius,
        hover = ResolvedButtonState(
            background = colors.buttonSecondaryBackgroundHover,
            foreground = colors.buttonSecondaryText,
            borderColor = colors.buttonSecondaryBorder,
            shadow = theme.shadow.subtle,
        ),
        pressed = ResolvedButtonState(
            background = colors.buttonSecondaryBackgroundPressed,
            foreground = colors.buttonSecondaryText,
            borderColor = colors.buttonSecondaryBorder,
            shadow = theme.shadow.subtle,
        ),
        selected = ResolvedButtonSelected(
            background = colors.buttonSelectedBackground,
            backgroundHover = colors.buttonSelectedBackgroundHover,
            backgroundPressed = colors.buttonSelectedBackgroundPressed,
            foreground = colors.buttonSelectedText,
            borderColor = colors.buttonSelectedBorder,
            shadow = theme.shadow.subtle,
            fillIcon = true,
        ),
        disabledBackground = colors.buttonDisabledBackground,
        disabledForeground = colors.buttonDisabledText,
        disabledBorderColor = null,
    )
    ButtonVariant.Ghost -> ResolvedButtonAppearance(
        background = Color.Transparent,
        foreground = colors.buttonGhostText,
        borderColor = null,
        borderWidth = 0.dp,
        shadow = null,
        radius = sizes.buttonRadius,
        hover = ResolvedButtonState(
            background = colors.buttonGhostBackgroundHover,
            foreground = colors.buttonGhostText,
            borderColor = null,
            shadow = null,
        ),
        pressed = ResolvedButtonState(
            background = colors.buttonGhostBackgroundPressed,
            foreground = colors.buttonGhostText,
            borderColor = null,
            shadow = null,
        ),
        selected = ResolvedButtonSelected(
            background = colors.buttonSelectedBackground,
            backgroundHover = colors.buttonSelectedBackgroundHover,
            backgroundPressed = colors.buttonSelectedBackgroundPressed,
            foreground = colors.buttonSelectedText,
            borderColor = colors.buttonSelectedBorder,
            shadow = null,
            fillIcon = true,
        ),
        disabledBackground = Color.Transparent,
        disabledForeground = colors.buttonDisabledText,
        disabledBorderColor = null,
    )
    ButtonVariant.Danger -> ResolvedButtonAppearance(
        background = colors.buttonDangerBackground,
        foreground = colors.buttonDangerText,
        borderColor = null,
        borderWidth = 0.dp,
        shadow = theme.shadow.subtle,
        radius = sizes.buttonRadius,
        hover = ResolvedButtonState(
            background = colors.buttonDangerBackgroundHover,
            foreground = colors.buttonDangerText,
            borderColor = null,
            shadow = theme.shadow.subtle,
        ),
        pressed = ResolvedButtonState(
            background = colors.buttonDangerBackgroundPressed,
            foreground = colors.buttonDangerText,
            borderColor = null,
            shadow = theme.shadow.subtle,
        ),
        selected = null,
        disabledBackground = colors.buttonDisabledBackground,
        disabledForeground = colors.buttonDisabledText,
        disabledBorderColor = null,
    )
}
