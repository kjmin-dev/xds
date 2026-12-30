package acme.ui

import acme.tokens.Border
import acme.tokens.Focus
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.horizontalDrag
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.abs
import kotlin.math.round
import kotlin.math.roundToInt
import kotlin.math.roundToLong

/**
 * Picks a number in a range by dragging the thumb along the track, or by pressing the track
 * where the value should be. Values snap to `step`. On a desktop the arrow keys move it by one
 * step, and so do a screen reader's adjust actions.
 *
 * @param label Shown above the track, and names the slider for a screen reader.
 * @param step The values the slider stops at are `min` plus whole steps.
 * @param showValue Shows the current value at the end of the label's line.
 * @param onValueChangeFinished Called with the value once the person is done with a change: as a
 *   press or a drag ends, and after a key or a step of a screen reader, where that changed it.
 */
@Composable
fun Slider(
    label: String,
    value: Float,
    onValueChange: (Float) -> Unit,
    modifier: Modifier = Modifier,
    min: Float = 0f,
    max: Float = 100f,
    step: Float = 1f,
    enabled: Boolean = true,
    showValue: Boolean = false,
    onValueChangeFinished: ((Float) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val keyboard = LocalInputModeManager.current.inputMode == InputMode.Keyboard
    val ltr = LocalLayoutDirection.current == LayoutDirection.Ltr
    val interactions = remember { MutableInteractionSource() }
    val focused by interactions.collectIsFocusedAsState()
    val current = snapped(value, min, max, step)
    val fraction = if (min.isFinite() && max.isFinite() && max > min) ((current - min) / (max - min)).coerceIn(0f, 1f) else 0f
    val text = sliderValueText(current, step)
    // Read by the gestures, which outlive the composition that started them.
    val latest by rememberUpdatedState(current)
    val change by rememberUpdatedState(onValueChange)
    val finished by rememberUpdatedState(onValueChangeFinished)
    val end = remember { ChangeEnd<Float>() }
    var width by remember { mutableIntStateOf(0) }
    val thumb = sizes.sliderThumb
    val thumbBorder = Border.widthThick
    val focus = Focus

    fun choose(next: Float) {
        val snappedNext = snapped(next, min, max, step)
        if (snappedNext != latest) {
            end.changed(snappedNext)
            change(snappedNext)
        }
    }

    // The thumb's center travels from half its width in from one end to as far from the other,
    // so it stays whole at the ends of the range.
    fun valueAt(x: Float, thumbPx: Float): Float {
        val travel = width - thumbPx
        if (travel <= 0f) return latest
        val along = ((x - thumbPx / 2) / travel).coerceIn(0f, 1f)
        return min + (if (ltr) along else 1f - along) * (max - min)
    }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        // The slider says its name and value itself, so a screen reader skips these.
        Row(Modifier.clearAndSetSemantics {}, horizontalArrangement = Arrangement.spacedBy(Space.s3)) {
            FieldLabel(label, enabled, Modifier.weight(1f))
            if (showValue) {
                // Figures of one width, so the label's line does not shift as the value changes.
                BasicText(text, style = Typography.detail.copy(fontFeatureSettings = "tnum").resolved(colors.textSecondary))
            }
        }
        Box(
            Modifier
                .fillMaxWidth()
                // The track is thinner than a finger: the area that reacts is `targetMin` tall.
                .height(maxOf(sizes.targetMin, thumb))
                .onSizeChanged { width = it.width }
                .semantics {
                    desktopAccessibleDescription(label, state = text)
                    // Said instead of a percentage of the range.
                    stateDescription = text
                    progressBarRangeInfo = ProgressBarRangeInfo(current, min..max, steps = stepsBetween(min, max, step))
                    if (enabled) {
                        setProgress { target ->
                            choose(target)
                            end.reach(finished)
                            true
                        }
                    } else {
                        disabled()
                    }
                }
                .onKeyEvent { event ->
                    if (
                        !enabled ||
                        event.type != KeyEventType.KeyDown ||
                        event.isCtrlPressed ||
                        event.isAltPressed ||
                        event.isMetaPressed
                    ) {
                        return@onKeyEvent false
                    }
                    // Right is toward the larger values only when the track reads left to right.
                    val key = when (event.key) {
                        Key.DirectionRight -> if (ltr) SliderKey.Increase else SliderKey.Decrease
                        Key.DirectionLeft -> if (ltr) SliderKey.Decrease else SliderKey.Increase
                        Key.DirectionUp -> SliderKey.Increase
                        Key.DirectionDown -> SliderKey.Decrease
                        Key.PageUp -> SliderKey.PageUp
                        Key.PageDown -> SliderKey.PageDown
                        Key.MoveHome -> SliderKey.Home
                        Key.MoveEnd -> SliderKey.End
                        else -> return@onKeyEvent false
                    }
                    choose(sliderKeyTarget(latest, min, max, step, key))
                    end.reach(finished)
                    true
                }
                .focusable(enabled, interactions)
                .pointerInput(enabled, ltr, min, max, step) {
                    if (!enabled) return@pointerInput
                    val thumbPx = thumb.toPx()
                    awaitEachChange(end, { finished }) {
                        val down = awaitFirstDown(requireUnconsumed = false)
                        // A mouse press moves the thumb at once. A finger on a page that scrolls
                        // may be starting a scroll, so the thumb waits to see which way it goes.
                        val touch = down.type == PointerType.Touch
                        if (!touch) choose(valueAt(down.position.x, thumbPx))
                        val drag = awaitHorizontalTouchSlopOrCancellation(down.id) { move, _ -> move.consume() }
                        if (drag != null) {
                            choose(valueAt(drag.position.x, thumbPx))
                            horizontalDrag(drag.id) { move ->
                                choose(valueAt(move.position.x, thumbPx))
                                move.consume()
                            }
                        } else if (touch) {
                            // Lifted without moving: a tap, which moves the thumb there. A scroll
                            // that took the gesture over leaves the finger down.
                            val last = currentEvent.changes.firstOrNull { it.id == down.id }
                            if (last != null && !last.pressed && !last.isConsumed) choose(valueAt(down.position.x, thumbPx))
                        }
                    }
                }
                .drawBehind {
                    val track = sizes.sliderTrack.toPx()
                    val radius = thumb.toPx() / 2
                    val middle = size.height / 2
                    val travel = size.width - 2 * radius
                    val x = if (ltr) radius + travel * fraction else size.width - radius - travel * fraction
                    val ends = CornerRadius(track / 2)
                    val fill = if (enabled) colors.sliderFill else colors.sliderDisabledFill
                    drawRoundRect(colors.sliderTrack, Offset(0f, middle - track / 2), Size(size.width, track), ends)
                    // From the start of the range, whichever side that is, to the thumb.
                    val (from, to) = if (ltr) 0f to x else x to size.width
                    drawRoundRect(fill, Offset(from, middle - track / 2), Size(to - from, track), ends)
                    val border = thumbBorder.toPx()
                    drawCircle(colors.sliderThumb, radius, Offset(x, middle))
                    // Inside the thumb's bounds, so the outline adds nothing to its size.
                    drawCircle(
                        if (enabled) colors.sliderThumbBorder else colors.sliderDisabledFill,
                        radius - border / 2,
                        Offset(x, middle),
                        style = Stroke(border),
                    )
                    if (focused && keyboard) {
                        // Around the thumb, which is where the keys act, with the gap of every
                        // other focus ring.
                        val ring = focus.width.toPx()
                        drawCircle(
                            colors.borderFocus,
                            radius + focus.offset.toPx() + ring / 2,
                            Offset(x, middle),
                            style = Stroke(ring),
                        )
                    }
                },
        )
    }
}

/**
 * Picks a lower and upper bound in a range with two thumbs, by dragging along the track or with
 * the arrow keys. Neither thumb crosses the other; values snap to `step`.
 *
 * @param label Shown above the track; each thumb is named with `label` and `start`/`end` from [Labels].
 * @param values The current lower and upper bounds.
 * @param onValuesChange Called whenever either bound changes.
 * @param step The values each thumb stops at are `min` plus whole steps.
 * @param showValue Shows the current bounds formatted with an en-dash at the end of the label's line.
 * @param onValuesChangeFinished Called with the bounds once the person is done with a change: as a
 *   press or a drag ends, and after a key or a step of a screen reader, where that changed them.
 */
@Composable
fun Slider(
    label: String,
    values: ClosedFloatingPointRange<Float>,
    onValuesChange: (ClosedFloatingPointRange<Float>) -> Unit,
    modifier: Modifier = Modifier,
    min: Float = 0f,
    max: Float = 100f,
    step: Float = 1f,
    enabled: Boolean = true,
    showValue: Boolean = false,
    onValuesChangeFinished: ((ClosedFloatingPointRange<Float>) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val labels = LocalLabels.current
    val density = LocalDensity.current
    val keyboard = LocalInputModeManager.current.inputMode == InputMode.Keyboard
    val ltr = LocalLayoutDirection.current == LayoutDirection.Ltr
    val startInteractions = remember { MutableInteractionSource() }
    val endInteractions = remember { MutableInteractionSource() }
    val startFocused by startInteractions.collectIsFocusedAsState()
    val endFocused by endInteractions.collectIsFocusedAsState()
    val current = normalizedRange(values, min, max, step)
    val startValue = current.start
    val endValue = current.endInclusive
    val startFraction = if (min.isFinite() && max.isFinite() && max > min) ((startValue - min) / (max - min)).coerceIn(0f, 1f) else 0f
    val endFraction = if (min.isFinite() && max.isFinite() && max > min) ((endValue - min) / (max - min)).coerceIn(0f, 1f) else 0f
    val startText = sliderValueText(startValue, step)
    val endText = sliderValueText(endValue, step)
    val rangeText = "$startText \u2013 $endText"
    val latest by rememberUpdatedState(current)
    val change by rememberUpdatedState(onValuesChange)
    val finished by rememberUpdatedState(onValuesChangeFinished)
    val end = remember { ChangeEnd<ClosedFloatingPointRange<Float>>() }
    var width by remember { mutableIntStateOf(0) }
    val thumb = sizes.sliderThumb
    val hitSize = maxOf(sizes.targetMin, thumb)
    val hitSizePx = with(density) { hitSize.roundToPx() }
    val thumbRadiusPx = with(density) { thumb.toPx() / 2f }
    val thumbBorder = Border.widthThick
    val focus = Focus

    fun chooseThumb(which: RangeThumb, target: Float) {
        val range = latest
        val snappedTarget = snapped(target, min, max, step)
        val next = when (which) {
            RangeThumb.Start -> snappedTarget.coerceIn(min, range.endInclusive)..range.endInclusive
            RangeThumb.End -> range.start..snappedTarget.coerceIn(range.start, max)
        }
        if (next != range) {
            end.changed(next)
            change(next)
        }
    }

    fun valueAt(x: Float, thumbPx: Float): Float {
        val travel = width - thumbPx
        if (travel <= 0f) return latest.start
        val along = ((x - thumbPx / 2f) / travel).coerceIn(0f, 1f)
        return min + (if (ltr) along else 1f - along) * (max - min)
    }

    // Start-relative offset: Modifier.offset mirrors automatically in RTL.
    fun thumbOffsetX(fraction: Float): Int {
        if (width <= 0) return 0
        val travel = (width - 2f * thumbRadiusPx).coerceAtLeast(0f)
        val centerFromStart = thumbRadiusPx + travel * fraction
        return (centerFromStart - hitSizePx / 2f).roundToInt().coerceIn(0, (width - hitSizePx).coerceAtLeast(0))
    }

    fun handleThumbKey(which: RangeThumb, key: Key): Boolean {
        val sliderKey = when (key) {
            Key.DirectionRight -> if (ltr) SliderKey.Increase else SliderKey.Decrease
            Key.DirectionLeft -> if (ltr) SliderKey.Decrease else SliderKey.Increase
            Key.DirectionUp -> SliderKey.Increase
            Key.DirectionDown -> SliderKey.Decrease
            Key.PageUp -> SliderKey.PageUp
            Key.PageDown -> SliderKey.PageDown
            Key.MoveHome -> SliderKey.Home
            Key.MoveEnd -> SliderKey.End
            else -> return false
        }
        val base = if (which == RangeThumb.Start) latest.start else latest.endInclusive
        chooseThumb(which, sliderKeyTarget(base, min, max, step, sliderKey))
        end.reach(finished)
        return true
    }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        Row(Modifier.clearAndSetSemantics {}, horizontalArrangement = Arrangement.spacedBy(Space.s3)) {
            FieldLabel(label, enabled, Modifier.weight(1f))
            if (showValue) {
                BasicText(
                    rangeText,
                    style = Typography.detail.copy(fontFeatureSettings = "tnum").resolved(colors.textSecondary),
                )
            }
        }
        Box(
            Modifier
                .fillMaxWidth()
                .height(hitSize)
                .onSizeChanged { width = it.width }
                .pointerInput(enabled, ltr, min, max, step) {
                    if (!enabled) return@pointerInput
                    val thumbPx = thumb.toPx()
                    awaitEachChange(end, { finished }) {
                        val down = awaitFirstDown(requireUnconsumed = false)
                        val touch = down.type == PointerType.Touch
                        val downTarget = valueAt(down.position.x, thumbPx)
                        val initialRange = latest
                        val travel = (width - thumbPx).coerceAtLeast(0f)
                        val startFrac = if (min.isFinite() && max.isFinite() && max > min) {
                            ((initialRange.start - min) / (max - min)).coerceIn(0f, 1f)
                        } else {
                            0f
                        }
                        val overlapCenterX = if (ltr) {
                            thumbPx / 2f + travel * startFrac
                        } else {
                            width - thumbPx / 2f - travel * startFrac
                        }
                        // On a mid-track overlap, defer locking the thumb until the first non-zero
                        // horizontal drag delta indicates which direction the user is moving.
                        val onMidTrackOverlap = initialRange.start == initialRange.endInclusive &&
                            initialRange.start > min &&
                            initialRange.endInclusive < max &&
                            (
                                snapped(downTarget, min, max, step) == initialRange.start ||
                                    abs(down.position.x - overlapCenterX) <= 1f
                                )
                        var activeThumb: RangeThumb? = if (onMidTrackOverlap) {
                            null
                        } else {
                            nearestRangeThumb(downTarget, initialRange, min, max)
                        }
                        if (!touch && activeThumb != null) chooseThumb(activeThumb, downTarget)
                        var slopDelta = 0f
                        val drag = awaitHorizontalTouchSlopOrCancellation(down.id) { move, over ->
                            slopDelta = over
                            move.consume()
                        }
                        if (drag != null) {
                            fun resolveThumb(dx: Float): RangeThumb? {
                                activeThumb?.let { return it }
                                if (dx == 0f) return null
                                val increasing = if (ltr) dx > 0f else dx < 0f
                                val picked = if (increasing) RangeThumb.End else RangeThumb.Start
                                activeThumb = picked
                                return picked
                            }
                            val firstDx = drag.position.x - down.position.x
                            resolveThumb(if (firstDx != 0f) firstDx else slopDelta)?.let { chosen ->
                                chooseThumb(chosen, valueAt(drag.position.x, thumbPx))
                            }
                            var lastX = drag.position.x
                            horizontalDrag(drag.id) { move ->
                                val dx = move.position.x - lastX
                                lastX = move.position.x
                                resolveThumb(dx)?.let { chosen ->
                                    chooseThumb(chosen, valueAt(move.position.x, thumbPx))
                                }
                                move.consume()
                            }
                        } else if (touch) {
                            val last = currentEvent.changes.firstOrNull { it.id == down.id }
                            if (last != null && !last.pressed && !last.isConsumed) {
                                activeThumb?.let { chooseThumb(it, downTarget) }
                            }
                        }
                    }
                }
                .drawBehind {
                    val track = sizes.sliderTrack.toPx()
                    val radius = thumb.toPx() / 2f
                    val middle = size.height / 2f
                    val travel = (size.width - 2f * radius).coerceAtLeast(0f)
                    val startX = if (ltr) radius + travel * startFraction else size.width - radius - travel * startFraction
                    val endX = if (ltr) radius + travel * endFraction else size.width - radius - travel * endFraction
                    val ends = CornerRadius(track / 2f)
                    val fill = if (enabled) colors.sliderFill else colors.sliderDisabledFill
                    drawRoundRect(colors.sliderTrack, Offset(0f, middle - track / 2f), Size(size.width, track), ends)
                    val fillFrom = minOf(startX, endX)
                    val fillTo = maxOf(startX, endX)
                    if (fillTo > fillFrom) {
                        drawRoundRect(fill, Offset(fillFrom, middle - track / 2f), Size(fillTo - fillFrom, track), ends)
                    }
                    val border = thumbBorder.toPx()
                    val ring = focus.width.toPx()
                    val ringOffset = focus.offset.toPx()
                    fun drawThumb(x: Float, showFocusRing: Boolean) {
                        drawCircle(colors.sliderThumb, radius, Offset(x, middle))
                        drawCircle(
                            if (enabled) colors.sliderThumbBorder else colors.sliderDisabledFill,
                            radius - border / 2f,
                            Offset(x, middle),
                            style = Stroke(border),
                        )
                        if (showFocusRing) {
                            drawCircle(
                                colors.borderFocus,
                                radius + ringOffset + ring / 2f,
                                Offset(x, middle),
                                style = Stroke(ring),
                            )
                        }
                    }
                    // Draw the focused thumb last so its ring is never covered when thumbs touch.
                    if (startFocused && !endFocused) {
                        drawThumb(endX, false)
                        drawThumb(startX, keyboard)
                    } else {
                        drawThumb(startX, startFocused && keyboard)
                        drawThumb(endX, endFocused && keyboard)
                    }
                },
        ) {
            Box(
                Modifier
                    .offset { IntOffset(thumbOffsetX(startFraction), 0) }
                    .size(hitSize)
                    .semantics {
                        desktopAccessibleDescription("$label, ${labels.start}", state = startText)
                        stateDescription = startText
                        progressBarRangeInfo = ProgressBarRangeInfo(
                            startValue,
                            min..endValue,
                            steps = stepsBetween(min, endValue, step),
                        )
                        if (enabled) {
                            setProgress { target ->
                                chooseThumb(RangeThumb.Start, target)
                                end.reach(finished)
                                true
                            }
                        } else {
                            disabled()
                        }
                    }
                    .onKeyEvent { event ->
                        if (
                            !enabled ||
                            event.type != KeyEventType.KeyDown ||
                            event.isCtrlPressed ||
                            event.isAltPressed ||
                            event.isMetaPressed
                        ) {
                            return@onKeyEvent false
                        }
                        handleThumbKey(RangeThumb.Start, event.key)
                    }
                    .focusable(enabled, startInteractions),
            )
            Box(
                Modifier
                    .offset { IntOffset(thumbOffsetX(endFraction), 0) }
                    .size(hitSize)
                    .semantics {
                        desktopAccessibleDescription("$label, ${labels.end}", state = endText)
                        stateDescription = endText
                        progressBarRangeInfo = ProgressBarRangeInfo(
                            endValue,
                            startValue..max,
                            steps = stepsBetween(startValue, max, step),
                        )
                        if (enabled) {
                            setProgress { target ->
                                chooseThumb(RangeThumb.End, target)
                                end.reach(finished)
                                true
                            }
                        } else {
                            disabled()
                        }
                    }
                    .onKeyEvent { event ->
                        if (
                            !enabled ||
                            event.type != KeyEventType.KeyDown ||
                            event.isCtrlPressed ||
                            event.isAltPressed ||
                            event.isMetaPressed
                        ) {
                            return@onKeyEvent false
                        }
                        handleThumbKey(RangeThumb.End, event.key)
                    }
                    .focusable(enabled, endInteractions),
            )
        }
    }
}

internal enum class RangeThumb { Start, End }

/**
 * What a change that is still going on has told the app last. It is what the end of the change
 * tells: the app may not have given it back by then.
 */
private class ChangeEnd<V : Any> {
    private var last: V? = null

    fun changed(value: V) {
        last = value
    }

    /** Tells [finished] of the end, unless nothing changed. */
    fun reach(finished: ((V) -> Unit)?) {
        val value = last ?: return
        last = null
        finished?.invoke(value)
    }
}

/** [awaitEachGesture], each of which ends the change it made, also where it is cut short. */
private suspend fun <V : Any> PointerInputScope.awaitEachChange(
    end: ChangeEnd<V>,
    finished: () -> ((V) -> Unit)?,
    gesture: suspend AwaitPointerEventScope.() -> Unit,
) = awaitEachGesture {
    try {
        gesture()
    } finally {
        end.reach(finished())
    }
}

internal fun normalizedRange(
    values: ClosedFloatingPointRange<Float>,
    min: Float,
    max: Float,
    step: Float,
): ClosedFloatingPointRange<Float> {
    val a = snapped(values.start, min, max, step)
    val b = snapped(values.endInclusive, min, max, step)
    return minOf(a, b)..maxOf(a, b)
}

internal fun nearestRangeThumb(
    target: Float,
    range: ClosedFloatingPointRange<Float>,
    min: Float = Float.NEGATIVE_INFINITY,
    max: Float = Float.POSITIVE_INFINITY,
): RangeThumb {
    if (range.start == range.endInclusive) {
        if (range.endInclusive >= max) return RangeThumb.Start
        if (range.start <= min) return RangeThumb.End
    }
    val startDist = abs(target - range.start)
    val endDist = abs(target - range.endInclusive)
    return when {
        startDist < endDist -> RangeThumb.Start
        endDist < startDist -> RangeThumb.End
        // When both thumbs overlap, moving below them picks Start and above them picks End so neither sticks at an edge.
        target < range.start -> RangeThumb.Start
        else -> RangeThumb.End
    }
}

/** A key that adjusts a [Slider], in left-to-right order. */
internal enum class SliderKey { Increase, Decrease, PageUp, PageDown, Home, End }

/**
 * The next value for a [Slider] after [key] from [current]. When [step] is not positive, arrow
 * keys move by 1% of the range and Page Up / Page Down move by 10% of the range.
 */
internal fun sliderKeyTarget(current: Float, min: Float, max: Float, step: Float, key: SliderKey): Float {
    if (!min.isFinite()) return 0f
    if (!max.isFinite() || max <= min) return min
    val base = if (current.isFinite()) current else min
    val span = max - min
    val validStep = step.isFinite() && step > 0f
    val unit = if (validStep) step else span / 100f
    val page = if (validStep) maxOf(step, span / 10f) else span / 10f
    val target = when (key) {
        SliderKey.Increase -> base + unit
        SliderKey.Decrease -> base - unit
        SliderKey.PageUp -> base + page
        SliderKey.PageDown -> base - page
        SliderKey.Home -> min
        SliderKey.End -> max
    }
    return snapped(target, min, max, step)
}

/** [value] moved to the nearest of the values the slider stops at, inside the range. */
internal fun snapped(value: Float, min: Float, max: Float, step: Float): Float {
    if (!min.isFinite()) return 0f
    if (!max.isFinite() || max <= min) return min
    if (!value.isFinite()) return min
    if (!step.isFinite() || step <= 0f) return value.coerceIn(min, max)
    val rawSteps = (value - min) / step
    if (!rawSteps.isFinite()) return value.coerceIn(min, max)
    val steps = rawSteps.roundToInt()
    return (min + steps * step).coerceIn(min, max)
}

/** How many values the slider stops at between its two ends, which a screen reader counts. */
private fun stepsBetween(min: Float, max: Float, step: Float): Int {
    if (!min.isFinite() || !max.isFinite() || !step.isFinite() || step <= 0f || max <= min) return 0
    val count = (max - min) / step
    return if (count.isFinite()) (count.roundToInt() - 1).coerceAtLeast(0) else 0
}

/** The value as the slider shows it: with as many decimals as [step] has, and no more. */
internal fun sliderValueText(value: Float, step: Float): String {
    val safeValue = if (value.isFinite()) value else 0f
    // Counted on the step as written: 0.25 has two decimals, 5 has none. A float is not exact,
    // so a digit is counted only while what is left is more than a rounding error.
    var decimals = 0
    var scaled = if (step.isFinite() && step > 0f) step.toDouble() else 0.0
    while (decimals < 4 && abs(scaled - round(scaled)) > 1e-4) {
        scaled *= 10
        decimals++
    }
    if (decimals == 0) return safeValue.roundToLong().toString()
    var factor = 1L
    repeat(decimals) { factor *= 10 }
    val units = (safeValue.toDouble() * factor).roundToLong()
    val sign = if (units < 0) "-" else ""
    val whole = abs(units) / factor
    val part = (abs(units) % factor).toString().padStart(decimals, '0')
    return "$sign$whole.$part"
}
