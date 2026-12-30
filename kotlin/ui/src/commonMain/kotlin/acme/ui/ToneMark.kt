package acme.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke

/**
 * What a [Banner] and a [Toast] put before their message for its tone. A screen reader does not
 * see it: the message says what happened. Public for a copy of either that `xds eject` makes.
 *
 * @param on The color of the surface the mark is on, which its sign lets through.
 */
@Composable
fun ToneMark(tone: BannerTone, color: Color, on: Color, modifier: Modifier = Modifier) {
    Canvas(modifier.size(LocalSizes.current.iconMd)) {
        drawCircle(color)
        sign(tone, on)
    }
}

/**
 * Each tone has its own mark, so the tone does not depend on color: i, a check, ! and a cross.
 * They are drawn rather than typed, so they do not depend on what glyphs the system font has.
 */
private fun DrawScope.sign(tone: BannerTone, color: Color) {
    // Coordinates are on the 20-unit grid of the circle.
    val unit = size.minDimension / 20f
    fun point(x: Float, y: Float) = Offset(x * unit, y * unit)
    fun line(from: Offset, to: Offset) = drawLine(color, from, to, strokeWidth = 2 * unit, cap = StrokeCap.Round)
    when (tone) {
        BannerTone.Info -> {
            drawCircle(color, radius = 1.25f * unit, center = point(10f, 6f))
            line(point(10f, 9.5f), point(10f, 14.5f))
        }
        BannerTone.Success -> {
            val check = Path().apply {
                moveTo(5.75f * unit, 10.5f * unit)
                lineTo(8.75f * unit, 13.5f * unit)
                lineTo(14.25f * unit, 7f * unit)
            }
            drawPath(check, color, style = Stroke(2 * unit, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
        BannerTone.Warning -> {
            line(point(10f, 5.5f), point(10f, 10.5f))
            drawCircle(color, radius = 1.25f * unit, center = point(10f, 14f))
        }
        BannerTone.Danger -> {
            line(point(6.75f, 6.75f), point(13.25f, 13.25f))
            line(point(13.25f, 6.75f), point(6.75f, 13.25f))
        }
    }
}
