package acme.ui

import acme.tokens.IconName
import acme.tokens.LocalTheme
import acme.tokens.Space
import acme.tokens.Radius
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

enum class BadgeTone : BadgeToneStyle {
    Neutral,
    Accent,
    Success,
    Warning,
    Danger,

    /** For a badge that sits on a picture, such as a duration on a thumbnail. */
    Overlay,
}

/**
 * A short status or category. The words carry the meaning; the color only reinforces it. `dot`
 * adds a small mark for live states such as "connected".
 *
 * @param icon Drawn before the label, after the dot, in the label's color.
 */
@Composable
fun Badge(
    label: String,
    modifier: Modifier = Modifier,
    tone: BadgeToneStyle = LocalComponentDefaults.current.badge.tone ?: BadgeTone.Neutral,
    dot: Boolean = false,
    icon: IconName? = null,
) {
    val appearance = resolveBadgeAppearance(
        tone = tone,
        theme = LocalTheme.current,
        colors = LocalColors.current,
        mode = LocalMode.current,
        contrast = LocalContrast.current,
    )
    val shape = RoundedCornerShape(Radius.full)
    val baseModifier = modifier
        .defaultMinSize(minHeight = LocalSizes.current.badge)
        .background(appearance.background, shape)
        .let {
            val borderColor = appearance.borderColor
            if (borderColor != null && appearance.borderWidth > 0.dp) {
                it.border(appearance.borderWidth, borderColor, shape)
            } else {
                it
            }
        }
        .padding(horizontal = Space.s2_5)
    Row(
        modifier = baseModifier,
        horizontalArrangement = Arrangement.spacedBy(Space.s1_5),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (dot) Box(Modifier.size(Space.s1_5).background(appearance.foreground, CircleShape))
        if (icon != null) Icon(icon, size = IconSize.Xs, color = appearance.foreground)
        BasicText(label, style = Typography.footnote.resolved(appearance.foreground), maxLines = 1)
    }
}
