package acme.ui

import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

enum class ProgressRingSize { Sm, Md, Lg }

/**
 * A determinate circular progress indicator, from 0 to 1, for uploads, downloads and timers.
 *
 * @param value From 0 to 1. Values outside are clamped.
 * @param label Says what is progressing. A screen reader announces it with the whole percentage.
 * @param size Defaults to [ComponentDefaults.progressRing], or [ProgressRingSize.Md].
 * @param showValue Draws the percentage centered inside `Md` and `Lg` rings, or inline beside `Sm`.
 */
@Composable
fun ProgressRing(
    value: Float,
    label: String,
    modifier: Modifier = Modifier,
    size: ProgressRingSize? = null,
    showValue: Boolean = false,
) {
    val resolvedSize = size ?: LocalComponentDefaults.current.progressRing.size ?: ProgressRingSize.Md
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val clamped = if (!value.isFinite()) 0f else value.coerceIn(0f, 1f)
    val percent = (clamped * 100f).roundToInt()
    val percentText = "$percent%"
    val diameter = when (resolvedSize) {
        ProgressRingSize.Sm -> sizes.progressRingSm
        ProgressRingSize.Md -> sizes.progressRingMd
        ProgressRingSize.Lg -> sizes.progressRingLg
    }
    val strokeWidth = when (resolvedSize) {
        ProgressRingSize.Sm -> 3.dp
        ProgressRingSize.Md -> 4.dp
        ProgressRingSize.Lg -> 5.dp
    }
    val trackColor = colors.progressTrack
    val fillColor = colors.progressFill
    val textColor = colors.textPrimary
    val valueStyle = (if (resolvedSize == ProgressRingSize.Lg) Typography.detail else Typography.footnote)
        .copy(fontFeatureSettings = "tnum")
        .resolved(textColor)

    val ringSemantics = Modifier.semantics {
        desktopAccessibleDescription(label, state = percentText)
        progressBarRangeInfo = ProgressBarRangeInfo(clamped, 0f..1f)
        stateDescription = percentText
    }

    @Composable
    fun RingCanvas() {
        Canvas(Modifier.size(diameter)) {
            val strokePx = strokeWidth.toPx()
            val inset = strokePx / 2f
            val arcSize = Size(this.size.width - strokePx, this.size.height - strokePx)
            val topLeft = Offset(inset, inset)
            drawArc(
                color = trackColor,
                startAngle = 0f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = topLeft,
                size = arcSize,
                style = Stroke(width = strokePx),
            )
            if (clamped > 0f) {
                drawArc(
                    color = fillColor,
                    startAngle = -90f,
                    sweepAngle = 360f * clamped,
                    useCenter = false,
                    topLeft = topLeft,
                    size = arcSize,
                    style = Stroke(width = strokePx, cap = StrokeCap.Round),
                )
            }
        }
    }

    if (resolvedSize == ProgressRingSize.Sm && showValue) {
        Row(
            modifier = modifier.then(ringSemantics),
            horizontalArrangement = Arrangement.spacedBy(Space.s2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            RingCanvas()
            // The outer node announces the percentage via stateDescription, so skip duplicate text.
            BasicText(
                text = percentText,
                modifier = Modifier.clearAndSetSemantics {},
                style = valueStyle,
                maxLines = 1,
            )
        }
    } else {
        Box(
            modifier = modifier.size(diameter).then(ringSemantics),
            contentAlignment = Alignment.Center,
        ) {
            RingCanvas()
            if (showValue) {
                BasicText(
                    text = percentText,
                    modifier = Modifier.clearAndSetSemantics {},
                    style = valueStyle,
                    maxLines = 1,
                )
            }
        }
    }
}
