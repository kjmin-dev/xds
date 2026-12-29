package acme.ui

import acme.tokens.DefaultTheme
import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PixelMap
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import java.util.Locale
import kotlin.math.abs
import kotlin.test.AfterTest
import kotlin.test.BeforeTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

@OptIn(ExperimentalTestApi::class)
class ChartTest {
    private val colors = DefaultTheme.light
    private val before = Locale.getDefault()

    @BeforeTest
    fun english() = Locale.setDefault(Locale.US)

    @AfterTest
    fun restore() = Locale.setDefault(before)

    private fun ComposeUiTest.show(
        series: List<ChartSeries>,
        categories: List<String>? = listOf("Mon", "Tue", "Wed"),
        variant: ChartVariant = ChartVariant.Bar,
        showAxis: Boolean = true,
        direction: LayoutDirection = LayoutDirection.Ltr,
    ) = setContent {
        AcmeTheme(Mode.Light, Input.Touch) {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                Box(Modifier.size(300.dp, 240.dp).background(LocalColors.current.backgroundBase).testTag("chart")) {
                    Chart("Visits", series, variant = variant, categories = categories, showAxis = showAxis, showLegend = false)
                }
            }
        }
    }

    private fun ComposeUiTest.pixels() = onNodeWithTag("chart").captureToImage().toPixelMap()

    private fun PixelMap.rowsOf(x: Int, color: Color) = (0 until height).filter { this[x, it].near(color) }

    private fun PixelMap.columnsOf(y: Int, color: Color) = (0 until width).filter { this[it, y].near(color) }

    private fun Color.near(other: Color) =
        abs(red - other.red) < 0.02f && abs(green - other.green) < 0.02f && abs(blue - other.blue) < 0.02f

    /** The first and last of each run of neighbours. */
    private fun List<Int>.runs(): List<IntRange> = fold(emptyList()) { runs, at ->
        val last = runs.lastOrNull()
        if (last != null && at == last.last + 1) runs.dropLast(1) + listOf(last.first..at) else runs + listOf(at..at)
    }

    private val IntRange.middle get() = (first + last) / 2f

    // behavior: Chart.drawsFromZero
    @Test
    fun barsAndAreasStartAtZeroAndNegativeValuesGoDownFromIt() = runComposeUiTest {
        show(listOf(ChartSeries("a", "A", listOf(40f, -20f, 20f))))
        val bars = pixels()
        val width = bars.width
        // A bar's middle in the middle row of the highest, and the same place under the axis.
        val ink = colors.chart1
        val runs = (0 until width).map { it to bars.rowsOf(it, ink) }.filter { it.second.isNotEmpty() }
        val groups = runs.map { it.first }.runs()
        assertEquals(3, groups.size, "a bar for each value")
        val rows = groups.map { bars.rowsOf(it.middle.toInt(), ink) }
        val zero = rows[0].last()
        assertTrue(abs(rows[2].last() - zero) <= 1, "both positive bars stand on zero")
        assertTrue(abs(rows[1].first() - zero) <= 3, "the negative one hangs from it")
        // 40 is twice 20, which it is not on an axis that starts at the lowest value.
        val heights = rows.map { it.last() - it.first() + 1 }
        assertEquals(2f, heights[0].toFloat() / heights[2], 0.1f)
        assertEquals(1f, heights[1].toFloat() / heights[2], 0.1f)
    }

    // behavior: Chart.showsCloseValues
    @Test
    fun aLineOfCloseValuesIsDrawnOverThemAndNotFromZero() {
        fun of(vararg values: Float, line: Boolean = true) =
            ChartScale.of(listOf(ChartSeries("a", "A", values.toList())), line)
        assertEquals(listOf(98f, 98.5f, 99f, 99.5f), of(98.2f, 98.6f, 99.1f, 98.9f).ticks)
        assertEquals(98.2f, of(98.2f, 98.4f).min, "a Float that is a little less than its decimal")
        assertEquals(0f, of(98.2f, 98.6f, line = false).min)
        assertEquals(0f, of(60f, 100f).min)
        assertEquals(0f, of(7f, 7f).min)
        assertEquals(listOf(98.2f, 98.21f), of(98.2f, 98.201f).ticks)
        runComposeUiTest {
            show(listOf(ChartSeries("a", "A", listOf(98.2f, 99.1f, 98.6f))), variant = ChartVariant.Line)
            val drawn = pixels()
            val rows = (0 until drawn.width).flatMap { drawn.rowsOf(it, colors.chart1) }
            assertTrue(rows.max() - rows.min() > drawn.height / 3, "$rows")
        }
    }

    @Test
    fun aZeroHasNoBarAndANumberThatIsNoneLeavesAGap() {
        val scale = ChartScale.of(listOf(ChartSeries("a", "A", listOf(3f, 0f, Float.NaN))))
        val plot = ChartPlot(Rect(0f, 0f, 300f, 100f), scale, 3, LayoutDirection.Ltr)
        val series = listOf(ChartSeries("a", "A", listOf(3f, 0f, Float.NaN)))
        assertEquals(1, plot.bars(series, 2f).size)
        assertEquals(listOf(2, 1), plot.runs(listOf(1f, 2f, Float.NaN, 3f)).map { it.size })
        assertTrue(0f in scale.ticks)
        assertEquals(listOf(0f, 1f), ChartScale.of(emptyList()).ticks)
        assertEquals(listOf(-90f, 0f), chartSlices(listOf(1f, 0f, -4f, 3f)).map { it.start })
    }

    // behavior: Chart.alignsLabels
    @Test
    fun aCategorysLabelIsUnderTheMiddleOfItsBar() {
        for (direction in LayoutDirection.entries) runComposeUiTest {
            show(listOf(ChartSeries("a", "A", listOf(30f, 30f, 30f))), listOf("I", "I", "I"), direction = direction)
            val drawn = pixels()
            val bars = drawn.columnsOf(drawn.height / 4, colors.chart1).runs().filter { it.last > it.first }
            assertEquals(3, bars.size)
            // The labels are under the axis, in the last line of the chart.
            val background = colors.backgroundBase
            val labels = (0 until drawn.width)
                .filter { x -> (208 until 224).any { y -> !drawn[x, y].near(background) } }
                .runs()
            assertEquals(3, labels.size, "$labels")
            bars.zip(labels).forEach { (bar, label) -> assertEquals(bar.middle, label.middle, 2f, "$direction") }
        }
    }

    // behavior: Chart.readsValues
    @Test
    fun aScreenReaderReadsTheValuesByCategoryFromTheSideReadingStarts() = runComposeUiTest {
        show(
            listOf(
                ChartSeries("a", "Visits", listOf(1234.5f, 0f, Float.NaN)),
                ChartSeries("b", "Orders", listOf(12f, -3f, 4f)),
            ),
            categories = listOf("Mon", "Tue"),
            direction = LayoutDirection.Rtl,
        )
        val first = onNodeWithContentDescription("Mon, Visits 1,234.5, Orders 12").getUnclippedBoundsInRoot()
        val second = onNodeWithContentDescription("Tue, Visits 0, Orders -3").getUnclippedBoundsInRoot()
        // A place without a name has its number, and a value that is none is not read.
        onNodeWithContentDescription("3, Orders 4").assertExists()
        assertTrue(first.left > second.left)
        onNodeWithContentDescription("Visits").assertExists()
    }

    @Test
    fun aPieReadsAndColorsItsSlicesByCategory() = runComposeUiTest {
        show(listOf(ChartSeries("a", "Share", listOf(1f, 1f), colorIndex = 3)), listOf("Web", "App"), ChartVariant.Pie)
        onNodeWithContentDescription("App, Share 1").assertExists()
        val drawn = pixels()
        assertTrue(drawn[170, 100].near(colors.chart3))
        assertTrue(drawn[130, 100].near(colors.chart4))
    }
}
