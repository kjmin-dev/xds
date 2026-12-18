package acme.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Visual form of a [Sparkline]. */
enum class SparklineVariant {
    Line,
    Bar,
}

/** Semantic color tone of a [Sparkline]. */
enum class SparklineTone {
    Accent,
    Success,
    Danger,
    Neutral,
}

/**
 * Renders an inline compact trend line or mini bar chart without axes or legends.
 *
 * @param data Ordered numeric series to plot.
 * @param label Accessible description of the trend exposed as image content description.
 * @param variant Draws either a polyline or vertical bars.
 * @param tone Semantic color taken from theme tokens.
 * @param width Width of the sparkline canvas.
 * @param height Height of the sparkline canvas.
 */
@Composable
fun Sparkline(
    data: List<Float>,
    label: String,
    modifier: Modifier = Modifier,
    variant: SparklineVariant = LocalComponentDefaults.current.sparkline.variant ?: SparklineVariant.Line,
    tone: SparklineTone = LocalComponentDefaults.current.sparkline.tone ?: SparklineTone.Accent,
    width: Dp = 96.dp,
    height: Dp = 28.dp,
) {
    val colors = LocalColors.current
    val strokeColor = when (tone) {
        SparklineTone.Accent -> colors.progressFill
        SparklineTone.Success -> colors.statusSuccess
        SparklineTone.Danger -> colors.statusDanger
        SparklineTone.Neutral -> colors.textSecondary
    }

    Canvas(
        modifier = modifier
            .size(width = width, height = height)
            .clearAndSetSemantics {
                contentDescription = label
                role = Role.Image
            },
    ) {
        if (data.isEmpty()) return@Canvas
        val minVal = data.min()
        val maxVal = data.max()
        val span = (maxVal - minVal).takeIf { it > 0f } ?: 1f

        when (variant) {
            SparklineVariant.Line -> {
                val strokeWidth = 2.dp.toPx()
                val pad = strokeWidth / 2f
                val usableHeight = (size.height - strokeWidth).coerceAtLeast(1f)
                if (data.size == 1) {
                    val y = size.height / 2f
                    drawLine(
                        color = strokeColor,
                        start = Offset(pad, y),
                        end = Offset(size.width - pad, y),
                        strokeWidth = strokeWidth,
                        cap = StrokeCap.Round,
                    )
                    return@Canvas
                }
                val stepX = (size.width - strokeWidth) / (data.size - 1)
                val path = Path()
                data.forEachIndexed { index, value ->
                    val x = pad + index * stepX
                    val norm = ((value - minVal) / span).coerceIn(0f, 1f)
                    val y = pad + (1f - norm) * usableHeight
                    if (index == 0) path.moveTo(x, y) else path.lineTo(x, y)
                }
                drawPath(
                    path = path,
                    color = strokeColor,
                    style = Stroke(
                        width = strokeWidth,
                        cap = StrokeCap.Round,
                        join = StrokeJoin.Round,
                    ),
                )
            }

            SparklineVariant.Bar -> {
                val gap = 2.dp.toPx()
                val totalGap = gap * (data.size - 1)
                val barWidth = ((size.width - totalGap) / data.size).coerceAtLeast(1f)
                val corner = CornerRadius(2.dp.toPx(), 2.dp.toPx())
                data.forEachIndexed { index, value ->
                    val norm = if (maxVal == minVal) 0.5f else ((value - minVal) / span).coerceIn(0f, 1f)
                    val barHeight = (size.height * (0.15f + 0.85f * norm)).coerceAtLeast(2.dp.toPx())
                    val left = index * (barWidth + gap)
                    val top = size.height - barHeight
                    drawRoundRect(
                        color = strokeColor,
                        topLeft = Offset(left, top),
                        size = Size(barWidth, barHeight),
                        cornerRadius = corner,
                    )
                }
            }
        }
    }
}
