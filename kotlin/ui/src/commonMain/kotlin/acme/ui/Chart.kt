package acme.ui

import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.min
import kotlin.math.roundToInt

/** Visual form of a [Chart]. */
enum class ChartVariant {
    Line,
    Area,
    Bar,
    Pie,
    Donut,
}

/** One data series plotted by a [Chart]. */
@Immutable
data class ChartSeries(
    val id: String,
    val label: String,
    val data: List<Float>,
    val colorIndex: Int? = null,
)

/**
 * Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts
 * with semantic series colors.
 *
 * @param label Accessible name describing the chart.
 * @param series Data series to plot.
 * @param variant Chart type.
 * @param categories X-axis category labels (or pie/donut slice labels).
 * @param height Chart drawing area height.
 * @param showGrid Draws horizontal reference grid lines on cartesian charts.
 * @param showLegend Displays the series legend below the chart.
 * @param showAxis Displays axis tick labels on cartesian charts.
 */
@Composable
fun Chart(
    label: String,
    series: List<ChartSeries>,
    modifier: Modifier = Modifier,
    variant: ChartVariant = LocalComponentDefaults.current.chart.variant ?: ChartVariant.Line,
    categories: List<String>? = null,
    height: Dp = 220.dp,
    showGrid: Boolean = true,
    showLegend: Boolean = true,
    showAxis: Boolean = true,
) {
    val colors = LocalColors.current
    val palette = listOf(
        colors.chart1,
        colors.chart2,
        colors.chart3,
        colors.chart4,
        colors.chart5,
        colors.chart6,
    )
    val gridColor = colors.chartGrid
    val axisColor = colors.chartAxis
    val axisStyle = Typography.detail.resolved(axisColor).copy(fontFeatureSettings = "tnum")
    val legendStyle = Typography.detail.resolved(colors.textSecondary)
    val isCircular = variant == ChartVariant.Pie || variant == ChartVariant.Donut

    val allValues = series.flatMap { it.data }.filter { it.isFinite() }
    val minVal = if (allValues.isEmpty()) 0f else min(0f, allValues.min())
    val maxVal = if (allValues.isEmpty()) 100f else {
        val raw = allValues.max()
        if (raw == minVal) minVal + 1f else raw
    }
    val span = (maxVal - minVal).takeIf { it > 0f } ?: 1f
    val ticks = List(4) { i ->
        val v = minVal + (span * i / 3f)
        formatTick(v)
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .semantics { contentDescription = label },
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        if (isCircular) {
            val first = series.firstOrNull()
            val rawValues = first?.data?.map { if (it.isFinite() && it > 0f) it else 0f } ?: emptyList()
            val total = rawValues.sum()

            Canvas(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(height)
                    .clearAndSetSemantics {
                        contentDescription = label
                        role = Role.Image
                    },
            ) {
                if (total <= 0f) return@Canvas
                val diameter = min(size.width, size.height) - 16.dp.toPx()
                if (diameter <= 0f) return@Canvas
                val strokeWidth = if (variant == ChartVariant.Donut) diameter * 0.22f else 0f
                val drawDiameter = if (variant == ChartVariant.Donut) diameter - strokeWidth else diameter
                val topLeft = Offset(
                    (size.width - drawDiameter) / 2f,
                    (size.height - drawDiameter) / 2f,
                )
                val arcSize = Size(drawDiameter, drawDiameter)
                var startAngle = -90f
                rawValues.forEachIndexed { idx, value ->
                    if (value <= 0f) return@forEachIndexed
                    val sweep = (value / total) * 360f
                    val sliceColor = palette[idx % palette.size]
                    if (variant == ChartVariant.Donut) {
                        drawArc(
                            color = sliceColor,
                            startAngle = startAngle,
                            sweepAngle = sweep,
                            useCenter = false,
                            topLeft = topLeft,
                            size = arcSize,
                            style = Stroke(width = strokeWidth),
                        )
                    } else {
                        drawArc(
                            color = sliceColor,
                            startAngle = startAngle,
                            sweepAngle = sweep,
                            useCenter = true,
                            topLeft = topLeft,
                            size = arcSize,
                        )
                    }
                    startAngle += sweep
                }
            }
        } else {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(height),
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                if (showAxis) {
                    Column(
                        modifier = Modifier
                            .width(36.dp)
                            .fillMaxHeight()
                            .padding(vertical = Space.s1),
                        verticalArrangement = Arrangement.SpaceBetween,
                        horizontalAlignment = Alignment.End,
                    ) {
                        for (tick in ticks.reversed()) {
                            BasicText(
                                text = tick,
                                style = axisStyle.copy(textAlign = TextAlign.End),
                                maxLines = 1,
                            )
                        }
                    }
                }
                Canvas(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clearAndSetSemantics {
                            contentDescription = label
                            role = Role.Image
                        },
                ) {
                    val padTop = 8.dp.toPx()
                    val padBottom = 8.dp.toPx()
                    val padH = 6.dp.toPx()
                    val innerW = (size.width - padH * 2f).coerceAtLeast(1f)
                    val innerH = (size.height - padTop - padBottom).coerceAtLeast(1f)

                    if (showGrid) {
                        val gridStroke = 1.dp.toPx()
                        for (i in 0..3) {
                            val y = padTop + (1f - i / 3f) * innerH
                            drawLine(
                                color = gridColor,
                                start = Offset(padH, y),
                                end = Offset(padH + innerW, y),
                                strokeWidth = gridStroke,
                            )
                        }
                    }

                    when (variant) {
                        ChartVariant.Line, ChartVariant.Area -> {
                            val lineWidth = 2.dp.toPx()
                            series.forEachIndexed { sIdx, s ->
                                if (s.data.isEmpty()) return@forEachIndexed
                                val seriesColor = resolveChartColor(palette, s, sIdx)
                                val points = s.data.mapIndexed { idx, value ->
                                    val safe = if (value.isFinite()) value else minVal
                                    val x = if (s.data.size == 1) {
                                        padH + innerW / 2f
                                    } else {
                                        padH + (idx.toFloat() / (s.data.size - 1)) * innerW
                                    }
                                    val y = padTop + (1f - ((safe - minVal) / span).coerceIn(0f, 1f)) * innerH
                                    Offset(x, y)
                                }

                                if (variant == ChartVariant.Area && points.isNotEmpty()) {
                                    val baseY = padTop + innerH
                                    val areaPath = Path().apply {
                                        moveTo(points.first().x, baseY)
                                        for (pt in points) lineTo(pt.x, pt.y)
                                        lineTo(points.last().x, baseY)
                                        close()
                                    }
                                    drawPath(
                                        path = areaPath,
                                        color = seriesColor.copy(alpha = 0.18f),
                                    )
                                }

                                if (points.size == 1) {
                                    drawCircle(
                                        color = seriesColor,
                                        radius = 3.dp.toPx(),
                                        center = points.first(),
                                    )
                                } else {
                                    val linePath = Path().apply {
                                        points.forEachIndexed { idx, pt ->
                                            if (idx == 0) moveTo(pt.x, pt.y) else lineTo(pt.x, pt.y)
                                        }
                                    }
                                    drawPath(
                                        path = linePath,
                                        color = seriesColor,
                                        style = Stroke(
                                            width = lineWidth,
                                            cap = StrokeCap.Round,
                                            join = StrokeJoin.Round,
                                        ),
                                    )
                                }
                            }
                        }

                        ChartVariant.Bar -> {
                            val count = series.maxOfOrNull { it.data.size } ?: 0
                            if (count > 0 && series.isNotEmpty()) {
                                val groupW = innerW / count
                                val groupPad = min(12.dp.toPx(), groupW * 0.2f)
                                val barGap = if (series.size > 1) 3.dp.toPx() else 0f
                                val barW = ((groupW - groupPad - barGap * (series.size - 1)) / series.size)
                                    .coerceAtLeast(2.dp.toPx())
                                val baseY = padTop + innerH
                                val corner = CornerRadius(2.dp.toPx(), 2.dp.toPx())

                                for (i in 0 until count) {
                                    val groupStart = padH + i * groupW + groupPad / 2f
                                    series.forEachIndexed { sIdx, s ->
                                        val raw = s.data.getOrNull(i) ?: 0f
                                        val safe = if (raw.isFinite()) raw else 0f
                                        val ratio = ((safe - minVal) / span).coerceIn(0f, 1f)
                                        val barH = (ratio * innerH).coerceAtLeast(2.dp.toPx())
                                        val left = groupStart + sIdx * (barW + barGap)
                                        drawRoundRect(
                                            color = resolveChartColor(palette, s, sIdx),
                                            topLeft = Offset(left, baseY - barH),
                                            size = Size(barW, barH),
                                            cornerRadius = corner,
                                        )
                                    }
                                }
                            }
                        }

                        ChartVariant.Pie, ChartVariant.Donut -> Unit
                    }
                }
            }

            if (showAxis && !categories.isNullOrEmpty()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 44.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    for (category in categories) {
                        BasicText(
                            text = category,
                            style = axisStyle,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }

        if (showLegend) {
            val legendEntries: List<Pair<String, Color>> = if (isCircular) {
                val first = series.firstOrNull()
                val count = first?.data?.size ?: 0
                List(count) { idx ->
                    val name = categories?.getOrNull(idx) ?: "${first?.label ?: "Slice"} ${idx + 1}"
                    name to palette[idx % palette.size]
                }
            } else {
                series.mapIndexed { idx, s -> s.label to resolveChartColor(palette, s, idx) }
            }

            if (legendEntries.isNotEmpty()) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(Space.s3),
                    verticalArrangement = Arrangement.spacedBy(Space.s1),
                ) {
                    for ((entryLabel, swatchColor) in legendEntries) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(Space.s1),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                Modifier
                                    .size(10.dp)
                                    .clip(RoundedCornerShape(Radius.sm))
                                    .background(swatchColor),
                            )
                            BasicText(
                                text = entryLabel,
                                style = legendStyle,
                                maxLines = 1,
                            )
                        }
                    }
                }
            }
        }
    }
}

private fun resolveChartColor(palette: List<Color>, series: ChartSeries, fallbackIndex: Int): Color {
    val raw = series.colorIndex ?: (fallbackIndex + 1)
    val wrapped = (((raw - 1) % palette.size) + palette.size) % palette.size
    return palette[wrapped]
}

private fun formatTick(value: Float): String {
    val rounded = (value * 10f).roundToInt() / 10f
    val asInt = rounded.toInt()
    return if (rounded == asInt.toFloat()) asInt.toString() else rounded.toString()
}
