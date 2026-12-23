package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Motion
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sign
import kotlinx.coroutines.launch

/** Visual tone of a [SwipeAction]. */
enum class SwipeActionTone { Accent, Danger }

/** One leading or trailing action revealed by a [SwipeableRow]. */
@Immutable
data class SwipeAction(
    val id: String,
    val label: String,
    val icon: IconName? = null,
    val tone: SwipeActionTone = SwipeActionTone.Accent,
)

// How fast (in dp per second) a finger leaves to have meant a flick.
private val FlickVelocity = 365.dp

/**
 * Touch list row that moves with the finger and shows the actions behind it: the
 * [leadingActions] at the side reading starts, the [trailingActions] at the other. Let go past
 * half their width, or with a flick, it stays open; a press on it or on one of the actions closes
 * it. Assistive technology has every action without a swipe.
 */
@Composable
fun SwipeableRow(
    label: String,
    modifier: Modifier = Modifier,
    leadingActions: List<SwipeAction> = emptyList(),
    trailingActions: List<SwipeAction> = emptyList(),
    onAction: ((String) -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    val colors = LocalColors.current
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val shape = RoundedCornerShape(Radius.md)
    val flick = with(LocalDensity.current) { FlickVelocity.toPx() }
    val spring = motionSpec<Float>(Motion.springDefaultDamping, Motion.springDefaultStiffness)

    // How far the row is moved toward the end of the line: over the leading actions when above 0,
    // over the trailing ones when below.
    val shift = remember { Animatable(0f) }
    var leadingWidth by remember { mutableIntStateOf(0) }
    var trailingWidth by remember { mutableIntStateOf(0) }
    // Where the finger has the row, without what holds it back past the actions.
    var finger by remember { mutableStateOf(0f) }
    val side by remember { derivedStateOf { if (abs(shift.value) < 0.5f) 0 else shift.value.sign.toInt() } }

    fun widthOf(side: Int) = when {
        side > 0 && leadingActions.isNotEmpty() -> leadingWidth
        side < 0 && trailingActions.isNotEmpty() -> trailingWidth
        else -> 0
    }
    fun isPast(at: Float) = at != 0f && abs(at) > widthOf(at.sign.toInt()) / 2f
    suspend fun settle(side: Int, velocity: Float = 0f) {
        shift.animateTo(side * widthOf(side).toFloat(), spring, velocity)
    }
    fun act(action: SwipeAction) {
        performAcmeHaptic(haptic, AcmeHaptic.Selection)
        onAction?.invoke(action.id)
        scope.launch { settle(0) }
    }
    LaunchedEffect(leadingActions.isEmpty(), trailingActions.isEmpty()) {
        if (side != 0 && widthOf(side) == 0) shift.snapTo(0f)
    }

    val custom = (leadingActions + trailingActions).map { action ->
        CustomAccessibilityAction(action.label) { act(action); true }
    }
    Box(
        modifier = modifier
            .fillMaxWidth()
            // Closed, the row is one thing to a screen reader, which its actions are offered on.
            // Open, the actions are buttons beside it.
            .semantics(mergeDescendants = side == 0) {
                contentDescription = label
                customActions = custom
            }
            .clip(shape)
            .background(colors.backgroundSurface)
            .draggable(
                orientation = Orientation.Horizontal,
                // Toward the end of the line is forward, whichever way that is.
                reverseDirection = LocalLayoutDirection.current == LayoutDirection.Rtl,
                state = rememberDraggableState { delta ->
                    finger += delta
                    val width = widthOf(finger.sign.toInt())
                    val over = abs(finger) - width
                    // Past the actions it follows less and less, and not at all to a side
                    // without any.
                    val next = when {
                        width == 0 -> 0f
                        over > 0 -> finger.sign * (width + over / 4)
                        else -> finger
                    }
                    if (isPast(next) && !isPast(shift.value)) performAcmeHaptic(haptic, AcmeHaptic.ImpactLight)
                    scope.launch { shift.snapTo(next) }
                },
                onDragStarted = {
                    shift.stop()
                    finger = shift.value
                },
                onDragStopped = { velocity ->
                    val at = shift.value.sign.toInt()
                    val opens = if (abs(velocity) > flick) velocity.sign.toInt() == at else isPast(shift.value)
                    // In the row's own scope: a drag that starts before it is over stops it there.
                    scope.launch { settle(if (opens) at else 0, velocity) }
                },
            ),
    ) {
        Box(Modifier.matchParentSize()) {
            SwipeActions(leadingActions, side > 0, ::act, Modifier.align(Alignment.CenterStart)) { leadingWidth = it }
            SwipeActions(trailingActions, side < 0, ::act, Modifier.align(Alignment.CenterEnd)) { trailingWidth = it }
        }
        Box(
            Modifier
                .offset { IntOffset(shift.value.roundToInt(), 0) }
                .fillMaxWidth()
                .background(colors.backgroundSurface),
        ) {
            Box(Modifier.fillMaxWidth().padding(Space.s3)) { content() }
            if (side != 0) {
                // A press on the open row closes it, and does nothing else.
                Box(Modifier.matchParentSize().pointerInput(Unit) { detectTapGestures { scope.launch { settle(0) } } })
            }
        }
        Box(Modifier.matchParentSize().border(Border.widthThin, colors.borderDefault, shape))
    }
}

@Composable
private fun SwipeActions(
    actions: List<SwipeAction>,
    shown: Boolean,
    onAct: (SwipeAction) -> Unit,
    modifier: Modifier,
    onWidth: (Int) -> Unit,
) {
    val colors = LocalColors.current
    Row(
        modifier = modifier
            .fillMaxHeight()
            .onSizeChanged { onWidth(it.width) }
            // Behind the closed row they are neither read nor reached by the keys: the row has
            // them as actions of its own.
            .then(if (shown) Modifier else Modifier.alpha(0f).clearAndSetSemantics {}.focusProperties { canFocus = false }),
    ) {
        for (action in actions) {
            val danger = action.tone == SwipeActionTone.Danger
            val ink = if (danger) colors.swipeDangerText else colors.swipeAccentText
            Row(
                modifier = Modifier
                    .fillMaxHeight()
                    .widthIn(min = LocalSizes.current.targetMin)
                    .background(if (danger) colors.swipeDangerBg else colors.swipeAccentBg)
                    .focusProperties { canFocus = shown }
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        enabled = shown,
                        role = Role.Button,
                    ) { onAct(action) }
                    .padding(horizontal = Space.s3),
                horizontalArrangement = Arrangement.spacedBy(Space.s1, Alignment.CenterHorizontally),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (action.icon != null) Icon(action.icon, size = IconSize.Sm, color = ink)
                BasicText(action.label, style = Typography.label.resolved(ink), maxLines = 1)
            }
        }
    }
}
