package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Motion
import acme.tokens.Shadow
import acme.tokens.Space
import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.rememberScrollableState
import androidx.compose.foundation.gestures.scrollable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollDispatcher
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.Velocity
import kotlin.math.roundToInt
import kotlinx.coroutines.launch

/**
 * Touch pull-to-refresh container. Pulling the content down from its top brings the indicator in,
 * and letting go past the threshold calls [onRefresh]; the app says how long it takes with
 * [refreshing]. The content may scroll by itself, be a part of a page that does, or not scroll at
 * all. Assistive technology has the refresh as a button before the content.
 *
 * @param label Names the refresh and its indicator.
 */
@Composable
fun PullToRefresh(
    refreshing: Boolean,
    onRefresh: () -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    content: @Composable () -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val name = label ?: LocalLabels.current.refresh
    val threshold = with(LocalDensity.current) { Space.s16.toPx() }
    val spring = motionSpec<Float>(Motion.springDefaultDamping, Motion.springDefaultStiffness)
    // How far in the indicator is: 1 where it stays while refreshing.
    val shown = remember { Animatable(if (refreshing) 1f else 0f) }
    val pull = remember { Pull() }
    val isRefreshing by rememberUpdatedState(refreshing)
    val refresh by rememberUpdatedState(onRefresh)
    LaunchedEffect(refreshing) { if (pull.distance == 0f) shown.animateTo(if (refreshing) 1f else 0f, spring) }

    val dispatcher = remember { NestedScrollDispatcher() }
    val connection = remember(threshold, spring) {
        object : NestedScrollConnection {
            fun pullBy(delta: Float) {
                val before = pull.distance
                pull.distance = (before + delta).coerceAtLeast(0f)
                if (before < threshold && pull.distance >= threshold) performAcmeHaptic(haptic, AcmeHaptic.ImpactLight)
                val way = pull.distance / threshold
                // Past the threshold it follows less, for the end of the way to be felt.
                scope.launch { shown.snapTo(if (way <= 1) way else 1 + (way - 1) / 4) }
            }

            override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                // A finger on its way back up takes the indicator with it before the content moves.
                if (pull.distance <= 0f || available.y >= 0f || source != NestedScrollSource.UserInput) return Offset.Zero
                val back = available.y.coerceAtLeast(-pull.distance)
                pullBy(back)
                return Offset(0f, back)
            }

            override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
                if (!pull.fingered || isRefreshing || source != NestedScrollSource.UserInput) return Offset.Zero
                // The page around the content scrolls back to its own top first.
                val page = if (pull.distance > 0f) Offset.Zero else dispatcher.dispatchPostScroll(consumed, available, source)
                val left = available.y - page.y
                // Whether this is a pull shows in how it starts: one that scrolls anything first
                // began further down.
                val pulls = pull.pulls ?: (left > 0f && consumed.y + page.y == 0f).also { pull.pulls = it }
                if (!pulls || left <= 0f) return page
                pullBy(left)
                return Offset(page.x, available.y)
            }

            override suspend fun onPreFling(available: Velocity): Velocity {
                if (pull.distance <= 0f) return Velocity.Zero
                val refreshes = pull.distance >= threshold && !pull.cancelled && !isRefreshing
                pull.distance = 0f
                if (refreshes) refresh()
                scope.launch {
                    // The app may answer with `refreshing` in the frame after.
                    withFrameNanos {}
                    if (pull.distance == 0f) shown.animateTo(if (isRefreshing) 1f else 0f, spring)
                }
                return available
            }
        }
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .pointerInput(Unit) {
                awaitPointerEventScope {
                    while (true) {
                        val changes = awaitPointerEvent(PointerEventPass.Initial).changes
                        val held = changes.any { it.pressed }
                        if (held && !pull.fingered) {
                            pull.pulls = null
                            pull.cancelled = false
                        }
                        // A gesture the system takes away ends in a release nothing has seen yet
                        // and that is consumed already.
                        if (!held && changes.any { it.previousPressed && it.isConsumed }) pull.cancelled = true
                        pull.fingered = held
                    }
                }
            }
            .nestedScroll(connection, dispatcher)
            // Takes nothing itself: it gives the pull of a content that does not scroll to the
            // connection above, as one that does gives what is left of its own.
            .scrollable(rememberScrollableState { 0f }, Orientation.Vertical),
    ) {
        content()
        Box(Modifier.matchParentSize().clipToBounds()) {
            if (!refreshing) {
                // Pulling is nothing a screen reader or a switch can do.
                Box(
                    Modifier.fillMaxWidth().height(Border.widthThick).semantics {
                        contentDescription = name
                        role = Role.Button
                        onClick(name) { refresh(); true }
                    },
                )
            }
            val visible by remember { derivedStateOf { shown.value > 0.01f } }
            if (visible) RefreshIndicator(refreshing, name, { shown.value }, Modifier.align(Alignment.TopCenter))
        }
    }
}

/** The gesture under way. Read when it moves and ends, never while drawing. */
private class Pull {
    var fingered = false
    var cancelled = false

    /** Whether the gesture is a pull, once it has moved. */
    var pulls: Boolean? = null

    /** How far the finger has pulled from the top of the content, in pixels. */
    var distance = 0f
}

@Composable
private fun RefreshIndicator(refreshing: Boolean, label: String, shown: () -> Float, modifier: Modifier) {
    val colors = LocalColors.current
    val side = LocalSizes.current.controlSm
    val rest = Space.s3
    Box(
        modifier = modifier
            .offset { IntOffset(0, ((side + rest).toPx() * shown() - side.toPx()).roundToInt()) }
            .size(side)
            .shadow(Shadow.raised, CircleShape)
            .background(colors.backgroundSurface, CircleShape)
            .border(Border.widthThin, colors.borderDefault, CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        if (refreshing) {
            Spinner(size = SpinnerSize.Sm, label = label)
        } else {
            Icon(
                IconName.RotateCw,
                Modifier.graphicsLayer { rotationZ = shown() * 180f },
                size = IconSize.Sm,
                color = colors.textSecondary,
            )
        }
    }
}
