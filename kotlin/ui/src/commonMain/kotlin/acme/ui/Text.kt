package acme.ui

import acme.tokens.Colors
import acme.tokens.LocalTheme
import acme.tokens.Typography
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.takeOrElse
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow

enum class TextTone {
    Primary,
    Secondary,
    Accent,
    Danger,
    Success,
    Warning,

    /** The color of the component the text is in, or primary: see [LocalContentColor]. The default. */
    Inherit,
}

@Composable
private fun toneColor(colors: Colors, tone: TextTone): Color = when (tone) {
    TextTone.Primary -> colors.textPrimary
    TextTone.Secondary -> colors.textSecondary
    TextTone.Accent -> colors.textAccent
    TextTone.Danger -> colors.statusDanger
    TextTone.Success -> colors.statusSuccess
    TextTone.Warning -> colors.statusWarning
    TextTone.Inherit -> LocalContentColor.current.takeOrElse { colors.textPrimary }
}

/**
 * Text in one of the design system's roles. It grows with the system's text size setting.
 *
 * Korean breaks between syllables, not between words: Compose has no word-based line breaking
 * outside Android 13 and later.
 *
 * @param style What the text is for: one of the [Typography] roles. Sets size, weight, line
 *   height and tracking together. Without it the text takes the style of the closest [Defaults],
 *   or else [LocalTextStyle]: body text, unless the component it is in sets another.
 * @param tone Without it the text takes the tone of the closest [Defaults], or else
 *   [LocalContentColor]: primary, unless the component it is in sets another color.
 * @param heading Marks the text as a heading for screen readers.
 */
@Composable
fun Text(
    text: String,
    modifier: Modifier = Modifier,
    style: TextStyle = LocalComponentDefaults.current.text.style ?: LocalTextStyle.current,
    tone: TextTone = LocalComponentDefaults.current.text.tone ?: TextTone.Inherit,
    heading: Boolean = false,
    maxLines: Int = Int.MAX_VALUE,
) {
    val defaultCustom = LocalComponentDefaults.current.text.customVariant
    val customResolved = if (
        defaultCustom != null &&
        LocalComponentDefaults.current.text.style == null &&
        style == LocalTextStyle.current
    ) {
        resolveTextAppearance(
            variant = defaultCustom,
            theme = LocalTheme.current,
            colors = LocalColors.current,
            mode = LocalMode.current,
            contrast = LocalContrast.current,
        )
    } else {
        null
    }
    val effectiveStyle = customResolved?.style ?: style
    val customColor = customResolved?.color
    val effectiveColor = if (
        customColor != null &&
        tone == TextTone.Inherit &&
        LocalComponentDefaults.current.text.tone == null
    ) {
        customColor
    } else {
        toneColor(LocalColors.current, tone)
    }
    BasicText(
        text = text,
        modifier = if (heading) modifier.semantics { heading() } else modifier,
        style = effectiveStyle.resolved(effectiveColor),
        overflow = TextOverflow.Ellipsis,
        maxLines = maxLines,
    )
}

/**
 * Renders [text] with a project-defined [CustomTextVariant] exported by
 * `xds export-variants --format compose`. An explicit [tone] overrides the variant's default color.
 */
@Composable
fun Text(
    text: String,
    style: CustomTextVariant,
    modifier: Modifier = Modifier,
    tone: TextTone? = null,
    heading: Boolean = false,
    maxLines: Int = Int.MAX_VALUE,
) {
    val resolved = resolveTextAppearance(
        variant = style,
        theme = LocalTheme.current,
        colors = LocalColors.current,
        mode = LocalMode.current,
        contrast = LocalContrast.current,
    )
    val customColor = resolved.color
    val effectiveColor = when {
        tone != null -> toneColor(LocalColors.current, tone)
        customColor != null -> customColor
        else -> toneColor(LocalColors.current, LocalComponentDefaults.current.text.tone ?: TextTone.Inherit)
    }
    BasicText(
        text = text,
        modifier = if (heading) modifier.semantics { heading() } else modifier,
        style = resolved.style.resolved(effectiveColor),
        overflow = TextOverflow.Ellipsis,
        maxLines = maxLines,
    )
}
