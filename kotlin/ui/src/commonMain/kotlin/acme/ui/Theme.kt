// Acme's Compose components. They take the same variants, sizes and tones as the web components
// in @acme/ui, the GPUI ones in the acme-ui crate and the React Native ones in @acme/ui-native,
// and draw them from the same design tokens.

package acme.ui

import androidx.compose.animation.core.spring
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.FiniteAnimationSpec
import acme.tokens.Colors
import acme.tokens.Contrast
import acme.tokens.DefaultTheme
import acme.tokens.Density
import acme.tokens.Focus
import acme.tokens.Font
import acme.tokens.Input
import acme.tokens.LocalTheme
import acme.tokens.Mode
import acme.tokens.MotionPreference
import acme.tokens.ShadowToken
import acme.tokens.Theme
import acme.tokens.TypographyTokens
import acme.tokens.colors
import acme.tokens.motion
import acme.tokens.sizes
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.selection.LocalTextSelectionColors
import androidx.compose.foundation.text.selection.TextSelectionColors
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
// Renamed: the tokens have a `Shadow` of their own.
import androidx.compose.ui.graphics.shadow.Shadow as DropShadow
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.platform.ViewConfiguration
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.offset

/** The color mode in effect. */
val LocalMode = staticCompositionLocalOf { Mode.Light }

/** The contrast in effect. */
val LocalContrast = staticCompositionLocalOf { Contrast.Standard }

/** The layout density in effect. */
val LocalDensity = staticCompositionLocalOf { Density.Comfortable }

/** The motion preference in effect. */
val LocalMotion = staticCompositionLocalOf { MotionPreference.Standard }

/**
 * The input device the sizes in effect are for. Components that take a different form for each
 * input device ask this, so the form always goes with the sizes: a menu is a popup for a pointer
 * and a sheet for touch.
 */
val LocalInput = staticCompositionLocalOf { platformInput }

/** The color tokens of the theme and mode in effect. */
val LocalColors = staticCompositionLocalOf<Colors> { DefaultTheme.light }

/** The control sizes of the theme and input device in effect. */
val LocalSizes = staticCompositionLocalOf { DefaultTheme.sizes(platformInput) }

// Whether a theme composable is above: a nested one keeps the mode and the input device of the
// one around it unless it is given its own.
private val LocalThemed = staticCompositionLocalOf { false }

/**
 * The color of the text and marks inside a component that sets its own fill or its own look for
 * the content it holds, such as the body of an [Accordion]. [Text] and [Icon] take it unless
 * they are given a tone or a color, and anything else a screen draws there should read it too.
 */
val LocalContentColor = compositionLocalOf { Color.Unspecified }

/**
 * The type role [Text] takes when it is given none: body text, unless a component that holds
 * content in a type of its own, such as the body of an [Accordion], sets another around it.
 */
val LocalTextStyle = compositionLocalOf { DefaultTheme.typography.body }

/** Whether the person asked the system for less motion. Animations check it and jump instead. */
val LocalReducedMotion = staticCompositionLocalOf { false }

/**
 * A spring from the motion tokens, or no animation at all when less motion was asked for.
 * `damping` is a ratio, where 1 does not overshoot.
 */
@Composable
fun <T> motionSpec(damping: Float, stiffness: Float): FiniteAnimationSpec<T> =
    if (LocalReducedMotion.current) snap() else spring(dampingRatio = damping, stiffness = stiffness)

/** The mode the system is in. */
@Composable
fun systemMode(): Mode = if (isSystemInDarkTheme()) Mode.Dark else Mode.Light

/**
 * Gives the components under it their tokens: the colors of [theme] for [mode], its sizes for
 * [input], and its shared values. It may be placed around the whole app or any part of it, and
 * one inside another applies to its own part only.
 *
 * @param mode The color mode. Without one, it is the mode of the theme composable around this
 *   one, or the system's mode when there is none.
 * @param input The input device the sizes are for. Without one, it is that of the theme
 *   composable around this one, or the platform's: pointer on the desktop, touch on phones.
 * @param theme The token values. Without one, it is the theme around this one, or
 *   [DefaultTheme].
 * @param fontFamily The family the app has bundled for the components' text, with a face for each
 *   weight the type roles use. Without one, it is that of the theme composable around this one, or
 *   the platform's font: a theme's `font.family` names fonts for the web, which Compose cannot
 *   load by name.
 * @param contrast Standard or more contrast. Without one, it is that of the theme composable
 *   around this one, or the system's setting when there is none.
 */
@Composable
fun AcmeTheme(
    mode: Mode = if (LocalThemed.current) LocalMode.current else systemMode(),
    input: Input = if (LocalThemed.current) LocalInput.current else platformInput,
    theme: Theme = LocalTheme.current,
    fontFamily: FontFamily? = LocalFontFamily.current,
    // After the others, so that a call that gives them in order still means what it did.
    contrast: Contrast = if (LocalThemed.current) LocalContrast.current else systemContrast(),
    density: Density = if (LocalThemed.current) LocalDensity.current else Density.Comfortable,
    motion: MotionPreference? = null,
    content: @Composable () -> Unit,
) {
    // The theme with its type roles in the family: what the components read from LocalTheme.
    val drawn = remember(theme, fontFamily) { if (fontFamily == null) theme else theme.drawnIn(fontFamily) }
    val colors = drawn.colors(mode, contrast)
    val sizes = drawn.sizes(input, density)
    val resolvedMotion = motion
        ?: if (LocalThemed.current) {
            LocalMotion.current
        } else if (systemReducedMotion()) {
            MotionPreference.Reduced
        } else {
            MotionPreference.Standard
        }
    val reducedMotion = resolvedMotion == MotionPreference.Reduced
    val platform = LocalViewConfiguration.current
    // Compose widens the area that reacts to a touch up to this size, whatever is drawn. Taking
    // it from the token makes every pressable part honor `targetMin` without changing its layout.
    val viewConfiguration = remember(platform, sizes) {
        object : ViewConfiguration by platform {
            override val minimumTouchTargetSize = DpSize(sizes.targetMin, sizes.targetMin)
        }
    }
    // A nested theme keeps an enclosing non-default text style (such as an Accordion body's),
    // while still adopting the new theme's body style when no inner component overrode it.
    val textStyle = if (!LocalThemed.current || LocalTextStyle.current == LocalTheme.current.typography.body) {
        drawn.typography.body
    } else {
        LocalTextStyle.current
    }
    CompositionLocalProvider(
        LocalThemed provides true,
        LocalTheme provides drawn,
        LocalFontFamily provides fontFamily,
        LocalMode provides mode,
        LocalContrast provides contrast,
        LocalDensity provides density,
        LocalMotion provides resolvedMotion,
        LocalInput provides input,
        LocalColors provides colors,
        LocalSizes provides sizes,
        LocalTextStyle provides textStyle,
        LocalReducedMotion provides reducedMotion,
        LocalViewConfiguration provides viewConfiguration,
        // An opaque highlight: the token set has no translucent colors to layer over text.
        LocalTextSelectionColors provides TextSelectionColors(
            handleColor = colors.accentDefault,
            backgroundColor = colors.accentSubtle,
        ),
        content = content,
    )
}

/** The family of the closest [AcmeTheme], or none for the platform's font. */
val LocalFontFamily = staticCompositionLocalOf<FontFamily?> { null }

/** This theme with every type role drawn in [family]. */
private fun Theme.drawnIn(family: FontFamily): Theme {
    fun TextStyle.inFamily() = copy(fontFamily = family)
    val type = typography
    return Theme(
        light = light,
        dark = dark,
        pointer = pointer,
        touch = touch,
        pointerCompact = pointerCompact,
        touchCompact = touchCompact,
        space = space,
        radius = radius,
        border = border,
        focus = focus,
        font = font,
        typography = TypographyTokens(
            display = type.display.inFamily(),
            title = type.title.inFamily(),
            heading = type.heading.inFamily(),
            body = type.body.inFamily(),
            bodyStrong = type.bodyStrong.inFamily(),
            label = type.label.inFamily(),
            detail = type.detail.inFamily(),
            footnote = type.footnote.inFamily(),
        ),
        motion = motion,
        motionReduced = motionReduced,
        shadow = shadow,
        glass = glass,
        lightMore = lightMore,
        darkMore = darkMore,
    )
}

// Every line takes the full line height with the text centered in it, as on the web. Compose
// would otherwise trim the first and last line, and single-line labels would sit off center.
private val FullLines = LineHeightStyle(
    alignment = LineHeightStyle.Alignment.Center,
    trim = LineHeightStyle.Trim.None,
)

/**
 * Draws a shadow token under a component of the given shape. Goes before the component's fill,
 * and nothing between it and the screen may clip, or the shadow is cut off.
 */
fun Modifier.shadow(token: ShadowToken, shape: Shape): Modifier = dropShadow(
    shape = shape,
    shadow = DropShadow(
        radius = token.blur,
        color = token.color,
        spread = token.spread,
        offset = DpOffset(token.offsetX, token.offsetY),
    ),
)

/** Draws a line inside the end of a bar beside the content, on the side that faces it. */
fun Modifier.endEdge(color: Color, width: Dp): Modifier = drawBehind {
    val stroke = width.toPx()
    val x = if (layoutDirection == LayoutDirection.Ltr) size.width - stroke / 2f else stroke / 2f
    drawLine(color, Offset(x, 0f), Offset(x, size.height), strokeWidth = stroke)
}

/** A type role ready to draw: in a color, with whole line boxes. */
fun TextStyle.resolved(color: Color): TextStyle = copy(color = color, lineHeightStyle = FullLines)

/**
 * This style in the theme's `font.family.mono`. The token names fonts for the web, and common
 * Compose code can ask for a font by no name but a generic family's, so of the token's names only
 * `monospace` has a counterpart here: [FontFamily.Monospace], which each platform draws in a
 * fixed-width font of its own. A theme whose list leaves the generic name out keeps the style's
 * own family, the app's bundled one included.
 */
@Composable
@ReadOnlyComposable
fun TextStyle.mono(): TextStyle =
    if ("monospace" in Font.familyMono) copy(fontFamily = FontFamily.Monospace) else this

/**
 * Draws the focus ring around a control, outside its bounds. Only when focus was moved by
 * keyboard: a control that was just pressed does not need to say where focus is. Goes before
 * the modifier that makes the control pressable.
 */
@Composable
fun Modifier.focusRing(shape: Shape, includeChildren: Boolean = false): Modifier {
    val inputModeManager = LocalInputModeManager.current
    val isPointer = LocalInput.current == Input.Pointer
    val color = LocalColors.current.borderFocus
    val focus = Focus
    var visible by remember { mutableStateOf(false) }
    // Where there is a mouse, pressing a control focuses it as well. Whether a press is under
    // way is noted on the way down to the control, so it is known by the time focus arrives.
    val press = remember { Press() }
    val tracked = if (isPointer) {
        this.pointerInput(Unit) {
            awaitPointerEventScope {
                while (true) {
                    press.underWay = awaitPointerEvent(PointerEventPass.Initial).changes.any { it.pressed }
                }
            }
        }
    } else {
        this
    }
    return tracked
        .onFocusChanged { visible = (if (includeChildren) it.hasFocus else it.isFocused) && !press.underWay }
        .drawWithContent {
            drawContent()
            if (!visible || inputModeManager.inputMode != InputMode.Keyboard) return@drawWithContent
            val width = focus.width.toPx()
            // The gap keeps the ring from blending into the control's own fill.
            val outset = focus.offset.toPx() + width / 2
            val outline = shape.createOutline(
                Size(size.width + outset * 2, size.height + outset * 2),
                layoutDirection,
                this,
            )
            translate(-outset, -outset) { drawOutline(outline, color, style = Stroke(width)) }
        }
}

// Read when focus changes, never while drawing, so it does not need to be observable state.
private class Press(var underWay: Boolean = false)

/**
 * Scrolls sideways when the content does not fit. A scrolling row cuts off what is drawn outside
 * it, which would cut the focus rings of the controls in it, so the part that scrolls reaches
 * past the row's bounds by a ring's width on every side. The row keeps its own size and place.
 */
@Composable
fun Modifier.sidewaysScroll(state: ScrollState): Modifier {
    val room = Focus.offset + Focus.width
    return this
        .layout { measurable, constraints ->
            val reach = room.roundToPx()
            val placeable = measurable.measure(constraints.offset(horizontal = 2 * reach, vertical = 2 * reach))
            layout(placeable.width - 2 * reach, placeable.height - 2 * reach) { placeable.place(-reach, -reach) }
        }
        .horizontalScroll(state)
        .padding(room)
}

/** Where an arrow key, Home or End moves in a list of focusable items. */
enum class FocusStep { Next, Previous, First, Last }

/**
 * The index [step] leads to from [current] among [count] items, wrapping at the ends. With
 * nothing current, [FocusStep.Next] starts at the first item and [FocusStep.Previous] at the last.
 */
fun moveIndex(current: Int?, count: Int, step: FocusStep): Int? {
    if (count <= 0) return null
    return when (step) {
        FocusStep.First -> 0
        FocusStep.Last -> count - 1
        FocusStep.Next -> if (current == null) 0 else (current + 1) % count
        FocusStep.Previous -> if (current == null) count - 1 else (current + count - 1) % count
    }
}

/**
 * The index [step] leads to from [current] among [enabled] items, skipping disabled entries and
 * wrapping at the ends. Returns null when no item is enabled.
 */
fun moveEnabledIndex(current: Int?, enabled: List<Boolean>, step: FocusStep): Int? {
    val stops = enabled.indices.filter { enabled[it] }
    if (stops.isEmpty()) return null
    val position = current?.let { stops.indexOf(it).takeIf { i -> i >= 0 } }
    val nextPosition = moveIndex(position, stops.size, step) ?: return null
    return stops[nextPosition]
}

/** The item that takes focus when a popup list opens: the selected enabled item, or the first enabled one. */
fun initialFocusedIndex(enabled: List<Boolean>, selected: List<Boolean>): Int? {
    val chosen = enabled.indices.firstOrNull { enabled[it] && selected.getOrElse(it) { false } }
    return chosen ?: enabled.indices.firstOrNull { enabled[it] }
}
