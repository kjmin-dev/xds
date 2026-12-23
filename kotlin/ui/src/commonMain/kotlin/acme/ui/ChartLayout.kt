package acme.ui

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.text.intl.Locale
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/** A value as a chart writes it: grouped, and with at most two decimals, as the app's locale does. */
internal fun formatChartNumber(value: Float): String =
    formatShortNumber(normalizeZero(value.toDouble()), Locale.current.toLanguageTag())

/**
 * The values a chart spans, and those its lines and labels are at. It holds every value and zero,
 * from which bars and areas start. Its ends and its [ticks] are whole steps from zero, so one of
 * them is zero.
 */
internal class ChartScale private constructor(val min: Float, val max: Float, val ticks: List<Float>) {
    companion object {
        fun of(series: List<ChartSeries>): ChartScale {
            var low = 0.0
            var high = 0.0
            for (value in series.flatMap { it.data }) {
                if (!value.isFinite()) continue
                low = min(low, value.toDouble())
                high = max(high, value.toDouble())
            }
            if (low == high) return ChartScale(0f, 1f, listOf(0f, 1f))
            val step = roundStep((high - low) / 3)
            val first = floor(low / step + 1e-6).toInt()
            val last = ceil(high / step - 1e-6).toInt()
            // Each from its own multiple: added up, tenths would drift.
            val ticks = (first..last).map { (it * step).toFloat() }
            return ChartScale(ticks.first(), ticks.last(), ticks)
        }

        /** The round number at or above [rough]: 1, 2, 2.5 or 5 times a power of ten. */
        private fun roundStep(rough: Double): Double {
            val power = 10.0.pow(floor(log10(rough)))
            return power * (listOf(1.0, 2.0, 2.5, 5.0).firstOrNull { it * power >= rough * 0.999 } ?: 10.0)
        }
    }
}

/**
 * Where the values of a chart with axes are: inside [plot], for [count] categories, from the side
 * reading starts.
 */
internal class ChartPlot(
    val plot: Rect,
    private val scale: ChartScale,
    private val count: Int,
    private val direction: LayoutDirection,
) {
    val zero: Float get() = y(0f)

    fun y(value: Float): Float = plot.top + (1 - (value - scale.min) / (scale.max - scale.min)) * plot.height

    /**
     * The middle of a place along the axis, where its category's label, a line's point and the
     * middle of its bars are.
     */
    fun x(index: Int): Float = fromStart((index + 0.5f) / count * plot.width)

    private fun fromStart(way: Float) = if (direction == LayoutDirection.Ltr) plot.left + way else plot.right - way

    /** The points of a line, in runs: a value that is no number leaves a gap in it. */
    fun runs(data: List<Float>): List<List<Offset>> {
        val runs = mutableListOf<MutableList<Offset>>()
        var open = false
        data.forEachIndexed { index, value ->
            if (value.isFinite()) {
                if (!open) runs.add(mutableListOf())
                runs.last().add(Offset(x(index), y(value)))
            }
            open = value.isFinite()
        }
        return runs
    }

    /**
     * The bars, by the place of their series: a group for each category with its middle where the
     * category's is. A bar goes from zero to its value, up or down. A zero has none, nor has a
     * value that is no number.
     *
     * @param gap The most there is between two bars of a group.
     */
    fun bars(series: List<ChartSeries>, gap: Float): List<Pair<Int, Rect>> {
        if (count == 0 || series.isEmpty()) return emptyList()
        val place = plot.width / count
        val between = if (series.size > 1) min(gap, place * 0.05f) else 0f
        val width = (place * 0.75f - between * (series.size - 1)) / series.size
        val group = width * series.size + between * (series.size - 1)
        return series.flatMapIndexed { at, one ->
            one.data.mapIndexedNotNull { index, value ->
                if (!value.isFinite() || value == 0f) return@mapIndexedNotNull null
                val start = (index + 0.5f) * place - group / 2 + at * (width + between)
                val a = fromStart(start)
                val b = fromStart(start + width)
                val end = y(value)
                at to Rect(min(a, b), min(zero, end), max(a, b), max(zero, end))
            }
        }
    }

    /** Of how many categories one is labelled, so that labels this wide do not run together. */
    fun labelEvery(labelWidth: Float): Int =
        if (count == 0) 1 else max(1, ceil(labelWidth / (plot.width / count)).toInt())
}

/** A slice of a pie: the place of its value, and where it starts and how far it goes, in degrees. */
internal class ChartSlice(val index: Int, val start: Float, val sweep: Float)

/**
 * The slices of a pie of [data], clockwise from the top. A slice has a size, so zero, a negative
 * value and one that is no number have none.
 */
internal fun chartSlices(data: List<Float>): List<ChartSlice> {
    val sized = data.withIndex().filter { it.value.isFinite() && it.value > 0f }
    val total = sized.sumOf { it.value.toDouble() }
    var start = -90f
    return sized.map { (index, value) ->
        val sweep = (value / total * 360).toFloat()
        ChartSlice(index, start, sweep).also { start += sweep }
    }
}
