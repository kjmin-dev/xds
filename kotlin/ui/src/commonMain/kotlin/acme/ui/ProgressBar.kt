package acme.ui

import acme.tokens.Motion
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.unit.LayoutDirection

/** How much of the bar the part is that goes across one of unknown length. */
private const val PassingPart = 2f / 5f

/**
 * How far along something is. Without a [value] the work is of unknown length: a part of the bar
 * goes across it, or, where less motion is asked for, the whole bar has a paler fill.
 *
 * @param value From 0 to 1. Values outside are clamped. Without it a screen reader hears no
 *   percentage.
 * @param label What is progressing. It is not drawn: a screen reader says it with the value.
 */
@Composable
fun ProgressBar(
    value: Float? = null,
    label: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalColors.current
    val fraction = value?.coerceIn(0f, 1f)
    Box(
        modifier
            .fillMaxWidth()
            .height(LocalSizes.current.progress)
            .clip(CircleShape)
            .background(colors.progressTrack)
            .clearAndSetSemantics {
                contentDescription = label
                progressBarRangeInfo =
                    if (fraction == null) ProgressBarRangeInfo.Indeterminate else ProgressBarRangeInfo(fraction, 0f..1f)
            },
    ) {
        when {
            fraction != null -> Box(Modifier.fillMaxHeight().fillMaxWidth(fraction).background(colors.progressFill, CircleShape))
            LocalReducedMotion.current -> Box(Modifier.fillMaxSize().alpha(0.5f).background(colors.progressFill))
            else -> PassingFill()
        }
    }
}

/** The part that comes in at the start of the bar and leaves at its end, over and over. */
@Composable
private fun PassingFill() {
    val fill = LocalColors.current.progressFill
    val pass = rememberInfiniteTransition().animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(Motion.durationPulse, easing = Motion.easingStandard), RepeatMode.Restart),
    )
    Box(
        Modifier.fillMaxSize().drawBehind {
            // Read while drawing, so a step of the part repaints the bar and recomposes nothing.
            val width = size.width * PassingPart
            val start = pass.value * (size.width + width) - width
            val left = if (layoutDirection == LayoutDirection.Rtl) size.width - start - width else start
            drawRoundRect(fill, Offset(left, 0f), Size(width, size.height), CornerRadius(size.height / 2))
        },
    )
}
