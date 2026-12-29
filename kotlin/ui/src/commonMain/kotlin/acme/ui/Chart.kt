package acme.ui

import acme.tokens.Border
import acme.tokens.Colors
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.math.max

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
    /**
     * Which of the six chart colors it has, from 1; that of its place among the series unless
     * set. The slices of a pie or a donut start from it.
     */
    val colorIndex: Int? = null,
)

/**
 * Values as lines, areas, bars, or the slices of a pie or a donut. Bars and areas start at zero,
 * and a negative value goes down from it. Assistive technology reads the values by category.
 *
 * @param label Accessible name describing the chart.
 * @param series Data series to plot. A pie and a donut are of the first one alone.
 * @param variant Chart type.
 * @param categories What the places along the axis, or the slices, are called: their numbers unless set.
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
    fun color(wanted: Int) = palette[(wanted - 1).mod(palette.size)]

    val round = variant == ChartVariant.Pie || variant == ChartVariant.Donut
    val drawn = if (round) series.take(1) else series
    val named = categories.orEmpty()
    val count = max(named.size, drawn.maxOfOrNull { it.data.size } ?: 0)
    val places = List(count) { named.getOrNull(it) ?: "${it + 1}" }
    val inks = if (round) {
        List(count) { color((drawn.firstOrNull()?.colorIndex ?: 1) + it) }
    } else {
        drawn.mapIndexed { at, one -> color(one.colorIndex ?: (at + 1)) }
    }
    val names = if (round) places else drawn.map { it.label }
    val art = ChartArt(
        colors = colors,
        inks = inks,
        measurer = rememberTextMeasurer(),
        labelStyle = Typography.footnote.resolved(colors.chartAxis).copy(fontFeatureSettings = "tnum"),
        thin = Border.widthThin,
        thick = Border.widthThick,
        labelGap = Space.s1,
        axisGap = Space.s2,
    )

    Column(
        modifier = modifier
            .fillMaxWidth()
            .semantics {
                contentDescription = label
                role = Role.Image
            },
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        Box(Modifier.fillMaxWidth().height(height)) {
            Canvas(Modifier.matchParentSize()) {
                if (size.minDimension <= 0f) return@Canvas
                if (round) {
                    round(art, drawn.firstOrNull()?.data.orEmpty(), hole = variant == ChartVariant.Donut)
                } else {
                    axes(art, variant, drawn, named, count, showGrid, showAxis)
                }
            }
            // A part of the chart for each category, from the side reading starts, to be found by
            // touch and read in order: a drawing tells assistive technology nothing.
            Row(Modifier.matchParentSize()) {
                places.forEachIndexed { index, place ->
                    val values = drawn.mapNotNull { one ->
                        one.data.getOrNull(index)?.takeIf { it.isFinite() }?.let { "${one.label} ${formatChartNumber(it)}" }
                    }
                    Box(
                        Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .semantics { contentDescription = (listOf(place) + values).joinToString(", ") },
                    )
                }
            }
        }

        if (showLegend && names.isNotEmpty()) {
            FlowRow(
                // The values name the series too.
                modifier = Modifier.clearAndSetSemantics {},
                horizontalArrangement = Arrangement.spacedBy(Space.s3),
                verticalArrangement = Arrangement.spacedBy(Space.s1),
            ) {
                names.forEachIndexed { index, name ->
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(Space.s1),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(Modifier.size(Space.s2).background(inks[index], RoundedCornerShape(Radius.sm)))
                        BasicText(name, style = Typography.footnote.resolved(colors.textSecondary))
                    }
                }
            }
        }
    }
}

/** What the drawing of a chart takes from the composition, which it cannot read itself. */
private class ChartArt(
    val colors: Colors,
    /** Those of the series, or of the slices. */
    val inks: List<Color>,
    val measurer: TextMeasurer,
    val labelStyle: TextStyle,
    val thin: Dp,
    val thick: Dp,
    val labelGap: Dp,
    val axisGap: Dp,
)

private fun DrawScope.round(art: ChartArt, data: List<Float>, hole: Boolean) {
    val thick = art.thick.toPx()
    val outer = max(1f, size.minDimension / 2 - thick)
    val outside = Rect(center, outer)
    val inside = Rect(center, if (hole) outer * 0.55f else 0f)
    val slices = chartSlices(data)
    for (slice in slices) {
        // An arc that ends where it starts is not drawn.
        val whole = slices.size == 1
        val path = Path().apply {
            fillType = PathFillType.EvenOdd
            if (whole) {
                addOval(outside)
                if (hole) addOval(inside)
            } else {
                arcTo(outside, slice.start, slice.sweep, forceMoveTo = true)
                if (hole) arcTo(inside, slice.start + slice.sweep, -slice.sweep, forceMoveTo = false) else lineTo(center.x, center.y)
                close()
            }
        }
        drawPath(path, art.inks[slice.index])
        if (!whole) drawPath(path, art.colors.backgroundSurface, style = Stroke(thick))
    }
}

private fun DrawScope.axes(
    art: ChartArt,
    variant: ChartVariant,
    series: List<ChartSeries>,
    categories: List<String>,
    count: Int,
    showGrid: Boolean,
    showAxis: Boolean,
) {
    fun label(text: String, style: TextStyle = art.labelStyle) = art.measurer.measure(text, style, maxLines = 1)
    fun widest(of: List<TextLayoutResult>) = of.maxOfOrNull { it.size.width } ?: 0

    val ltr = layoutDirection == LayoutDirection.Ltr
    val thick = art.thick.toPx()
    val scale = ChartScale.of(series, line = variant == ChartVariant.Line)
    // The sign of a number is before it in every language that writes it with these digits.
    val numberStyle = art.labelStyle.copy(textDirection = TextDirection.Ltr)
    val ticks = scale.ticks.map { label(formatChartNumber(it), numberStyle) }
    val names = categories.map { label(it) }
    val line = ticks.first().size.height
    val axisGap = art.axisGap.toPx()
    val gutter = if (showAxis) widest(ticks) + axisGap else 0f
    // Half a line above the highest value, whose label is centered on it.
    val top = line / 2f + thick
    val bottom = if (showAxis) line + art.labelGap.toPx() else thick
    val left = if (ltr) gutter else 0f
    val at = ChartPlot(
        plot = Rect(left, top, left + max(1f, size.width - gutter), max(top + 1f, size.height - bottom)),
        scale = scale,
        count = count,
        direction = layoutDirection,
    )
    fun across(y: Float, color: Color) =
        drawLine(color, Offset(at.plot.left, y), Offset(at.plot.right, y), art.thin.toPx())

    if (showGrid) for (tick in scale.ticks) if (tick != 0f) across(at.y(tick), art.colors.chartGrid)
    if (showAxis) {
        ticks.forEachIndexed { index, text ->
            val x = if (ltr) gutter - axisGap - text.size.width else size.width - gutter + axisGap
            drawText(text, topLeft = Offset(x, at.y(scale.ticks[index]) - text.size.height / 2f))
        }
        val every = at.labelEvery(widest(names) + art.labelGap.toPx())
        names.forEachIndexed { index, text ->
            if (index % every == 0) {
                drawText(text, topLeft = Offset(at.x(index) - text.size.width / 2f, size.height - text.size.height))
            }
        }
    }

    if (variant == ChartVariant.Bar) {
        for ((one, bar) in at.bars(series, gap = thick)) {
            drawRoundRect(art.inks[one], bar.topLeft, bar.size, CornerRadius(thick))
        }
    }
    val lines = if (variant == ChartVariant.Bar) {
        emptyList()
    } else {
        series.flatMapIndexed { one, it -> at.runs(it.data).map { run -> one to run } }
    }
    if (variant == ChartVariant.Area) {
        for ((one, run) in lines) {
            val area = Path().apply {
                moveTo(run.first().x, at.zero)
                for (point in run) lineTo(point.x, point.y)
                lineTo(run.last().x, at.zero)
                close()
            }
            drawPath(area, art.inks[one].copy(alpha = 0.18f))
        }
    }
    // Over the bars and the areas, which start at it.
    if (scale.holdsZero) across(at.zero, art.colors.chartAxis)
    for ((one, run) in lines) {
        if (run.size == 1) {
            // A value alone has no line to be on.
            drawCircle(art.inks[one], thick, run.single())
            continue
        }
        val path = Path().apply {
            moveTo(run.first().x, run.first().y)
            for (point in run.drop(1)) lineTo(point.x, point.y)
        }
        drawPath(path, art.inks[one], style = Stroke(thick, cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
}
