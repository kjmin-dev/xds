package acme.ui

import acme.tokens.Border
import acme.tokens.Motion
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.animation.core.AnimationSpec
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.snapping.rememberSnapFlingBehavior
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.coerceAtLeast
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch

/** One selectable option in a [WheelPicker]. */
@Immutable
data class WheelOption(
    val value: String,
    val label: String,
    /** Whether the wheel passes over the option and never settles on it. */
    val disabled: Boolean = false,
)

// How many options are in sight.
private const val WheelRows = 5

// How far, in degrees, each option leans back from the one before it: the drum's curve.
private const val WheelLean = 22f

/**
 * Touch-oriented vertical drum selector for choosing one value from an ordered list of options.
 * It turns under the finger and settles on an option, passing over the disabled ones, which it
 * then reports to [onValueChange]; a [value] the app changes turns it. The arrow keys and
 * assistive technology step through the options.
 */
@Composable
fun WheelPicker(
    label: String,
    options: List<WheelOption>,
    value: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    onValueChange: ((String) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val shape = RoundedCornerShape(Radius.md)
    // A row of the list, and what a larger text adds to its line.
    val line = Typography.body.lineHeight
    val grown = with(LocalDensity.current) { line.toDp() } - line.value.dp
    val extent = LocalSizes.current.listRowCompact + grown.coerceAtLeast(0.dp)
    val extentPx = with(LocalDensity.current) { extent.roundToPx() }
    val chosen = options.indexOfFirst { it.value == value }
    val state = rememberLazyListState(chosen.coerceAtLeast(0))
    val wheel = remember(state) { Wheel(state) }
    wheel.extent = extentPx
    wheel.options = options
    wheel.duration = if (LocalReducedMotion.current) 0 else Motion.durationNormal
    val easing = Motion.easingStandard
    val latest by rememberUpdatedState(value)
    val report by rememberUpdatedState(onValueChange)

    suspend fun turn(index: Int) = wheel.turnTo(index) { tween(it, easing = easing) }

    /** Reports the option at [index], and has the wheel back at the value of an app that keeps it. */
    suspend fun choose(index: Int) {
        val next = wheel.options.getOrNull(index)?.value ?: return
        if (next == latest) return
        report?.invoke(next)
        withFrameNanos {}
        withFrameNanos {}
        val kept = wheel.options.indexOfFirst { it.value == latest }
        if (kept >= 0 && kept != index) turn(kept)
    }

    // Turns to the app's value.
    LaunchedEffect(value, options) { if (chosen >= 0) turn(chosen) }
    LaunchedEffect(state) {
        snapshotFlow { state.isScrollInProgress }.drop(1).collect { moving ->
            // Only what a finger or a mouse's wheel turned is a choice. A finger that holds the
            // wheel still is no choice yet, and the scroll goes on until it lifts.
            if (moving || wheel.turning) return@collect
            val open = wheel.closestOpen() ?: return@collect
            scope.launch {
                turn(open)
                if (!state.isScrollInProgress && wheel.middle == open) choose(open)
            }
        }
    }
    LaunchedEffect(state) {
        var before = wheel.middle
        snapshotFlow { wheel.middle }.collect { middle ->
            if (middle != before) {
                wheel.way = if (middle < before) -1 else 1
                if (!wheel.turning) performAcmeHaptic(haptic, AcmeHaptic.Selection)
            }
            before = middle
        }
    }

    val open = options.indices.filter { !options[it].disabled }
    val place = open.indexOf(chosen)
    fun stepTo(place: Int): Boolean {
        val index = open.getOrNull(place) ?: return false
        performAcmeHaptic(haptic, AcmeHaptic.Selection)
        scope.launch { choose(index) }
        return true
    }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        // The wheel has it as its name.
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(extent * WheelRows)
                .focusRing(shape)
                .onKeyEvent { event ->
                    if (!enabled || event.type != KeyEventType.KeyDown) return@onKeyEvent false
                    when (event.key) {
                        Key.DirectionDown -> stepTo(place + 1)
                        Key.DirectionUp -> stepTo(place - 1)
                        else -> return@onKeyEvent false
                    }
                    true
                }
                .focusable(enabled)
                // Inside the focus, which it would otherwise take from the wheel's semantics.
                .clearAndSetSemantics {
                    val current = options.getOrNull(chosen)?.label
                    desktopAccessibleDescription(label, state = current)
                    if (current != null) stateDescription = current
                    progressBarRangeInfo = ProgressBarRangeInfo(
                        current = place.coerceAtLeast(0).toFloat(),
                        range = 0f..open.lastIndex.coerceAtLeast(0).toFloat(),
                        steps = (open.size - 2).coerceAtLeast(0),
                    )
                    if (enabled) setProgress { stepTo(it.roundToInt()) } else disabled()
                }
                .clip(shape)
                .background(if (enabled) colors.backgroundSurface else colors.backgroundDisabled)
                .border(Border.widthThin, colors.borderDefault, shape),
            contentAlignment = Alignment.Center,
        ) {
            Box(Modifier.fillMaxWidth().height(extent)) {
                for (edge in listOf(Alignment.TopCenter, Alignment.BottomCenter)) {
                    Box(Modifier.align(edge).fillMaxWidth().height(Border.widthThin).background(colors.borderStrong))
                }
            }
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                state = state,
                // The first and the last option turn to the middle too.
                contentPadding = PaddingValues(vertical = extent * (WheelRows / 2)),
                flingBehavior = rememberSnapFlingBehavior(state),
                userScrollEnabled = enabled,
            ) {
                items(options.size, key = { options[it].value }) { index ->
                    val option = options[index]
                    val inMiddle by remember(index) { derivedStateOf { wheel.middle == index } }
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(extent)
                            .graphicsLayer {
                                rotationX = -wheel.distanceOf(index).coerceIn(-3f, 3f) * WheelLean
                                cameraDistance = 16 * density
                            }
                            .pointerInput(index, enabled, option.disabled) {
                                if (enabled && !option.disabled) detectTapGestures {
                                    scope.launch {
                                        turn(index)
                                        if (wheel.middle == index) choose(index)
                                    }
                                }
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        BasicText(
                            text = option.label,
                            style = (if (inMiddle) Typography.bodyStrong else Typography.body).resolved(
                                when {
                                    !enabled || option.disabled -> colors.textDisabled
                                    inMiddle -> colors.textPrimary
                                    else -> colors.textSecondary
                                },
                            ),
                            overflow = TextOverflow.Ellipsis,
                            maxLines = 1,
                        )
                    }
                }
            }
        }
    }
}

/** Where a [WheelPicker] has turned to, in options. */
private class Wheel(private val state: LazyListState) {
    var extent = 1
    var duration = 0
    var options: List<WheelOption> = emptyList()

    /** Whether the wheel turns by itself, to an option it was asked for. */
    var turning = false

    /** The way the wheel last turned. */
    var way = 1

    private val position: Float get() = state.firstVisibleItemIndex + state.firstVisibleItemScrollOffset / extent.toFloat()

    /** The option in the middle. */
    val middle: Int get() = position.roundToInt()

    fun distanceOf(index: Int): Float = index - position

    /** The closest option to the middle that can be chosen, the way the wheel turned first. */
    fun closestOpen(): Int? {
        val at = middle
        for (by in options.indices) {
            for (index in listOf(at + by * way, at - by * way)) {
                if (options.getOrNull(index)?.disabled == false) return index
            }
        }
        return null
    }

    suspend fun turnTo(index: Int, spec: (Int) -> AnimationSpec<Float>) {
        val way = index - position
        if (abs(way) * extent < 0.5f) return
        turning = true
        try {
            if (duration == 0) state.scrollToItem(index) else state.animateScrollBy(way * extent, spec(duration))
        } catch (interrupted: CancellationException) {
            // A finger took the wheel, and where it leaves it is a choice of its own.
            currentCoroutineContext().ensureActive()
        } finally {
            turning = false
        }
    }
}
