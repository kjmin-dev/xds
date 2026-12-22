package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Shadow
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.toRect
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionOnScreen
import androidx.compose.ui.node.GlobalPositionAwareModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.platform.InspectorInfo
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.relocation.bringIntoView
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.toSize
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** One coachmark step in a [Tour]. */
@Immutable
data class TourStep(
    val id: String,
    val title: String,
    val description: String,
    /**
     * The name of the element the step is about, which has it from [Modifier.tourTarget]. Without
     * one, or while nothing on the screen has it, the step is in the middle.
     */
    val target: String? = null,
)

/** Names an element for a [TourStep] to point at. */
fun Modifier.tourTarget(name: String): Modifier = this then TourTargetElement(name)

// The tour is not above its targets in the tree, and its layer is a window of its own, so neither
// a composition local nor coordinates lead from one to the other.
private val targets = mutableStateListOf<TourTargetNode>()

private data class TourTargetElement(val name: String) : ModifierNodeElement<TourTargetNode>() {
    override fun create() = TourTargetNode(name)

    override fun update(node: TourTargetNode) {
        node.name = name
    }

    override fun InspectorInfo.inspectableProperties() {
        this.name = "tourTarget"
        properties["name"] = this@TourTargetElement.name
    }
}

private class TourTargetNode(name: String) : Modifier.Node(), GlobalPositionAwareModifierNode {
    var name by mutableStateOf(name)
    var bounds by mutableStateOf<Rect?>(null)
        private set

    override fun onGloballyPositioned(coordinates: LayoutCoordinates) {
        bounds = coordinates.boundsOnScreen()
    }

    override fun onAttach() {
        targets.add(this)
    }

    override fun onDetach() {
        targets.remove(this)
        bounds = null
    }
}

private fun LayoutCoordinates.boundsOnScreen(): Rect? =
    if (isAttached) Rect(positionOnScreen(), size.toSize()).takeIf { it.left.isFinite() && it.top.isFinite() } else null

/**
 * Step-by-step coachmark walkthrough over the app: the page is dimmed except for the target of the
 * step, which is scrolled into view, and the card of the step is beside it. The card has the focus
 * while the tour is open. Escape and Back skip the tour, and a press on the page does nothing.
 *
 * @param onOpenChange Called with false as the tour is skipped or finished.
 * @param onComplete Called as the last step is finished, before [onOpenChange].
 */
@Composable
fun Tour(
    open: Boolean,
    steps: List<TourStep>,
    modifier: Modifier = Modifier,
    currentStep: Int = 0,
    skipLabel: String? = null,
    previousLabel: String? = null,
    nextLabel: String? = null,
    finishLabel: String? = null,
    onStepChange: ((Int) -> Unit)? = null,
    onOpenChange: ((Boolean) -> Unit)? = null,
    onComplete: (() -> Unit)? = null,
) {
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val haptic = LocalHapticFeedback.current
    val skip = { onOpenChange?.invoke(false) ?: Unit }
    // As it closes, the tour goes from the step it was at, whatever the app starts over with.
    var last by remember { mutableStateOf<Pair<TourStep, Int>?>(null) }
    val at = currentStep.coerceIn(0, max(0, steps.lastIndex))
    val now = steps.getOrNull(at)?.takeIf { open }?.let { it to at }
    SideEffect { if (now != null) last = now }

    ModalPanel(open && steps.isNotEmpty(), onDismiss = skip) { shown, focus ->
        val (step, index) = now ?: last ?: return@ModalPanel
        val target = targets.lastOrNull { step.target != null && it.name == step.target }
        LaunchedEffect(target) {
            // The page may come up in the same frame as the tour, and scrolls once it is laid out.
            withFrameNanos {}
            if (target?.isAttached == true) target.bringIntoView()
        }
        LaunchedEffect(step.id) {
            withFrameNanos {}
            if (open) focus.requestFocus()
        }

        var layer by remember { mutableStateOf<Rect?>(null) }
        val around = with(LocalDensity.current) { Space.s1.toPx() }
        val lit = layer?.let { on -> target?.bounds?.translate(-on.topLeft)?.inflate(around) }
        Box(
            Modifier
                .fillMaxSize()
                .onGloballyPositioned { layer = it.boundsOnScreen() }
                .graphicsLayer { alpha = shown() }
                // The page is dimmed for the tour, and takes no presses during it.
                .pointerInput(Unit) { detectTapGestures {} },
        ) {
            TourScrim(lit)
            Column(
                modifier = modifier
                    .beside(lit)
                    .shadow(Shadow.overlay, RoundedCornerShape(Radius.lg))
                    .background(colors.tourBackground, RoundedCornerShape(Radius.lg))
                    .border(Border.widthThin, colors.tourBorder, RoundedCornerShape(Radius.lg))
                    .semantics {
                        desktopPaneTitle("${step.title}, ${formatStepProgressLabel(labels.stepProgress, index + 1, steps.size)}")
                    }
                    .focusRequester(focus)
                    .focusable()
                    .verticalScroll(rememberScrollState())
                    .padding(Space.s4),
                verticalArrangement = Arrangement.spacedBy(Space.s3),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(Space.s3),
                ) {
                    BasicText(
                        step.title,
                        Modifier.weight(1f).alignByBaseline().semantics { heading() },
                        style = Typography.title.resolved(colors.tourText),
                    )
                    BasicText(
                        "${index + 1} / ${steps.size}",
                        Modifier.alignByBaseline(),
                        style = Typography.footnote.resolved(colors.tourText),
                    )
                }
                BasicText(step.description, style = Typography.body.resolved(colors.tourText))
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalArrangement = Arrangement.spacedBy(Space.s2),
                    itemVerticalAlignment = Alignment.CenterVertically,
                ) {
                    Button(skipLabel ?: labels.skip, skip, variant = ButtonVariant.Ghost, size = ControlSize.Sm)
                    Row(horizontalArrangement = Arrangement.spacedBy(Space.s2)) {
                        if (index > 0) {
                            Button(
                                label = previousLabel ?: labels.back,
                                onClick = {
                                    performAcmeHaptic(haptic, AcmeHaptic.Selection)
                                    onStepChange?.invoke(index - 1)
                                },
                                variant = ButtonVariant.Secondary,
                                size = ControlSize.Sm,
                            )
                        }
                        val finishes = index >= steps.lastIndex
                        Button(
                            label = if (finishes) finishLabel ?: labels.finish else nextLabel ?: labels.next,
                            onClick = {
                                if (finishes) {
                                    performAcmeHaptic(haptic, AcmeHaptic.NotificationSuccess)
                                    onComplete?.invoke()
                                    skip()
                                } else {
                                    performAcmeHaptic(haptic, AcmeHaptic.Selection)
                                    onStepChange?.invoke(index + 1)
                                }
                            },
                            variant = ButtonVariant.Primary,
                            size = ControlSize.Sm,
                        )
                    }
                }
            }
        }
    }
}

/** Dims all but [lit]. */
@Composable
private fun TourScrim(lit: Rect?) {
    val color = LocalColors.current.scrim
    val radius = Radius.md
    Canvas(Modifier.fillMaxSize()) {
        val path = Path().apply {
            fillType = PathFillType.EvenOdd
            addRect(size.toRect())
            if (lit != null) addRoundRect(RoundRect(lit, CornerRadius(radius.toPx())))
        }
        drawPath(path, color)
    }
}

/**
 * Under [target] or, without the room there, over it, and in line with the side reading starts at;
 * in the middle without one. Always inside the window's safe area.
 */
@Composable
private fun Modifier.beside(target: Rect?): Modifier {
    val insets = WindowInsets.safeDrawing
    val space = Space
    return layout { measurable, constraints ->
        val direction: LayoutDirection = layoutDirection
        val edge = space.s4.roundToPx()
        val gap = space.s2.roundToPx()
        val left = max(edge, insets.getLeft(this, direction))
        val top = max(edge, insets.getTop(this))
        val right = constraints.maxWidth - max(edge, insets.getRight(this, direction))
        val bottom = constraints.maxHeight - max(edge, insets.getBottom(this))
        val width = min((space.s16 * 6).roundToPx(), right - left).coerceAtLeast(0)
        val placeable = measurable.measure(Constraints(width, width, 0, (bottom - top).coerceAtLeast(0)))
        val height = placeable.height
        val x: Int
        val y: Int
        if (target == null) {
            x = (constraints.maxWidth - width) / 2
            y = (constraints.maxHeight - height) / 2
        } else {
            x = if (direction == LayoutDirection.Ltr) target.left.roundToInt() else target.right.roundToInt() - width
            val under = target.bottom.roundToInt() + gap
            val over = target.top.roundToInt() - gap - height
            y = when {
                under + height <= bottom -> under
                over >= top -> over
                // Neither has the room, so it covers a part of the target on the side with more.
                bottom - target.bottom >= target.top - top -> bottom - height
                else -> top
            }
        }
        layout(constraints.maxWidth, constraints.maxHeight) {
            placeable.place(
                x.coerceIn(left, max(left, right - width)),
                y.coerceIn(top, max(top, bottom - height)),
            )
        }
    }
}
