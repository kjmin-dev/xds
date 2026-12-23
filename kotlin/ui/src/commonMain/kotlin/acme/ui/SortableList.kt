package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Motion
import acme.tokens.Radius
import acme.tokens.Shadow
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.animation.core.AnimationSpec
import androidx.compose.animation.core.animate
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.focusTarget
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.zIndex
import kotlin.math.abs
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.launch

/** One item in a [SortableList]. */
@Immutable
data class SortableListItem(
    val id: String,
    val label: String,
    val description: String? = null,
    /** Whether the item keeps its place: it cannot be moved, and the others go past it. */
    val disabled: Boolean = false,
)

/**
 * The ids of [items] with [id] at [place] among those that can move, or null when it cannot get
 * there. A disabled item stays where it is.
 */
internal fun reordered(items: List<SortableListItem>, id: String, place: Int): List<String>? {
    val movable = items.filterNot { it.disabled }.map { it.id }
    if (id !in movable || place !in movable.indices) return null
    val moved = (movable - id).toMutableList().apply { add(place, id) }.iterator()
    return items.map { if (it.disabled) it.id else moved.next() }
}

/**
 * Reorderable list. A drag by its handle lifts a row, the others make way for it, and letting go
 * puts it there; Escape puts it back. The move up and move down buttons, which name the item they
 * move, do the same without a drag.
 *
 * @param onReorder Called once for each move, with the ids in their new order. The app gives them
 *   back in [items]; the row goes back to its place if it does not.
 */
@Composable
fun SortableList(
    label: String,
    items: List<SortableListItem>,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    moveUpLabel: String? = null,
    moveDownLabel: String? = null,
    onReorder: ((List<String>) -> Unit)? = null,
) {
    val labels = LocalLabels.current
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val list = remember { SortableRows(scope) }
    list.items = items
    list.gap = with(LocalDensity.current) { Space.s2.roundToPx() }.toFloat()
    list.spec = motionSpec(Motion.springDefaultDamping, Motion.springDefaultStiffness)
    list.onPlaceChange = { performAcmeHaptic(haptic, AcmeHaptic.Selection) }
    val report by rememberUpdatedState(onReorder)
    val listFocus = remember { FocusRequester() }
    val inView = remember { BringIntoViewRequester() }
    val margin = with(LocalDensity.current) { Space.s8.toPx() }
    val slack = with(LocalDensity.current) { Space.s2.toPx() }
    val lifted = list.lifted

    // A drag whose item is gone, or may not move any more, is over.
    LaunchedEffect(items, enabled) {
        if (lifted != null && (!enabled || items.none { it.id == lifted && !it.disabled })) list.putBack() else list.follow()
    }
    LaunchedEffect(lifted) {
        if (lifted == null) return@LaunchedEffect
        // For Escape, which goes to what has the focus.
        listFocus.requestFocus()
        // At an edge of the page the row is held there, and the page scrolls under it: that moves
        // the row along the list, which asks for the next bit of the page.
        snapshotFlow { list.wantedInView(margin, slack) }.conflate().collect { if (it != null) inView.bringIntoView(it) }
    }

    val movable = items.filterNot { it.disabled }.map { it.id }
    Column(
        modifier = modifier
            .fillMaxWidth()
            .alpha(if (enabled) 1f else 0.5f)
            .semantics {
                contentDescription = label
                collectionInfo = CollectionInfo(rowCount = items.size, columnCount = 1)
            }
            .onPreviewKeyEvent { event ->
                val cancels = list.lifted != null && event.type == KeyEventType.KeyDown && event.key == Key.Escape
                if (cancels) list.putBack()
                cancels
            }
            .focusRequester(listFocus)
            // Not `focusable`, which would scroll the page to the list as a row is lifted.
            .focusProperties { canFocus = lifted != null }
            .focusTarget()
            .bringIntoViewRequester(inView)
            .onGloballyPositioned { list.positionedAt(it.positionInWindow().y) },
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        items.forEachIndexed { index, item ->
            key(item.id) {
                val place = movable.indexOf(item.id)
                val row = remember { list.row(item.id) }
                // One that comes back is a new row, in its place.
                DisposableEffect(Unit) { onDispose { list.forget(item.id) } }
                SortableRow(
                    item = item,
                    lifted = lifted == item.id,
                    canMove = enabled && !item.disabled && movable.size > 1,
                    up = "${moveUpLabel ?: labels.moveUp}, ${item.label}",
                    down = "${moveDownLabel ?: labels.moveDown}, ${item.label}",
                    canMoveUp = enabled && place > 0,
                    canMoveDown = enabled && place >= 0 && place < movable.lastIndex,
                    onMove = { by ->
                        reordered(items, item.id, place + by)?.let {
                            performAcmeHaptic(haptic, AcmeHaptic.Selection)
                            onReorder?.invoke(it)
                        }
                    },
                    onLift = {
                        performAcmeHaptic(haptic, AcmeHaptic.ImpactLight)
                        list.lift(item.id, it)
                    },
                    onDrag = { list.dragTo(item.id, it) },
                    onDrop = { list.drop(item.id)?.let { report?.invoke(it) } },
                    onCancel = { if (list.lifted == item.id) list.putBack() },
                    modifier = Modifier
                        .semantics { collectionItemInfo = CollectionItemInfo(index, 1, 0, 1) }
                        // Over the rows it passes, and until it has come to rest.
                        .zIndex(if (lifted == item.id || list.settling == item.id) 1f else 0f)
                        .onPlaced { row.placed(index, it.positionInParent().y, it.size.height.toFloat()) },
                    shift = { row.shift },
                )
            }
        }
    }
}

@Composable
private fun SortableRow(
    item: SortableListItem,
    lifted: Boolean,
    canMove: Boolean,
    up: String,
    down: String,
    canMoveUp: Boolean,
    canMoveDown: Boolean,
    onMove: (Int) -> Unit,
    onLift: (Float) -> Unit,
    onDrag: (Float) -> Unit,
    onDrop: () -> Unit,
    onCancel: () -> Unit,
    shift: () -> Float,
    modifier: Modifier,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    val lift by rememberUpdatedState(onLift)
    val drag by rememberUpdatedState(onDrag)
    val drop by rememberUpdatedState(onDrop)
    val cancel by rememberUpdatedState(onCancel)

    val upFocus = remember { FocusRequester() }
    val downFocus = remember { FocusRequester() }
    var upFocused by remember { mutableStateOf(false) }
    var downFocused by remember { mutableStateOf(false) }
    // The button the keyboard moved the row with, which turns itself off at the end of the list.
    var pressed by remember { mutableStateOf(0) }
    LaunchedEffect(canMoveUp, canMoveDown) {
        if (pressed < 0 && !canMoveUp && canMoveDown) downFocus.requestFocus()
        if (pressed > 0 && !canMoveDown && canMoveUp) upFocus.requestFocus()
        pressed = 0
    }

    Box(modifier) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .graphicsLayer { translationY = shift() }
                .then(if (lifted) Modifier.shadow(Shadow.raised, shape) else Modifier)
                .clip(shape)
                .background(colors.backgroundSurface)
                .border(Border.widthThin, if (lifted) colors.borderStrong else colors.borderDefault, shape)
                .padding(end = Space.s3),
            horizontalArrangement = Arrangement.spacedBy(Space.s2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.size(LocalSizes.current.targetMin), contentAlignment = Alignment.Center) {
                Icon(IconName.GripVertical, size = IconSize.Sm, color = if (canMove) colors.textSecondary else colors.textDisabled)
            }
            Column(Modifier.weight(1f).padding(vertical = Space.s2)) {
                Text(item.label, style = Typography.body, tone = if (item.disabled) TextTone.Secondary else TextTone.Primary)
                if (item.description != null) {
                    Text(item.description, style = Typography.footnote, tone = TextTone.Secondary)
                }
            }
            IconButton(
                icon = IconName.ChevronUp,
                label = up,
                onClick = {
                    if (upFocused) pressed = -1
                    onMove(-1)
                },
                modifier = Modifier.focusRequester(upFocus).onFocusChanged { upFocused = it.isFocused },
                enabled = canMoveUp,
                variant = ButtonVariant.Ghost,
                size = ControlSize.Sm,
            )
            IconButton(
                icon = IconName.ChevronDown,
                label = down,
                onClick = {
                    if (downFocused) pressed = 1
                    onMove(1)
                },
                modifier = Modifier.focusRequester(downFocus).onFocusChanged { downFocused = it.isFocused },
                enabled = canMoveDown,
                variant = ButtonVariant.Ghost,
                size = ControlSize.Sm,
            )
        }
        if (canMove) {
            // Over the grip and not on it: one that moved with the finger would see it stand still,
            // and miss a part of its way. The buttons do for assistive technology what it does.
            Box(
                Modifier
                    .matchParentSize()
                    .wrapContentWidth(Alignment.Start)
                    .width(LocalSizes.current.targetMin)
                    .pointerInput(Unit) {
                        detectDragGestures(
                            orientationLock = null,
                            // From where the finger went down: a fast one is far from there by
                            // the time it counts as a drag.
                            onDragStart = { down, _, _ -> lift(down.position.y) },
                            onDragEnd = { drop() },
                            onDragCancel = { cancel() },
                        ) { change, _ ->
                            change.consume()
                            drag(change.position.y)
                        }
                    },
            )
        }
    }
}

/**
 * Where the rows of a [SortableList] are drawn, which during a move is not where they are laid
 * out: the order of the layout is the app's alone.
 */
private class SortableRows(private val scope: CoroutineScope) {
    var items: List<SortableListItem> = emptyList()
    var gap = 0f
    lateinit var spec: AnimationSpec<Float>
    var onPlaceChange: () -> Unit = {}

    var lifted by mutableStateOf<String?>(null)
        private set
    var settling by mutableStateOf<String?>(null)
        private set
    private var place = 0
    private var top = 0f
    private val rows = mutableMapOf<String, RowShift>()

    // How far down the window the finger is and was as it went down, and how far down the row it
    // holds it.
    private var finger by mutableFloatStateOf(0f)
    private var start = 0f
    private var grip = 0f

    fun row(id: String): RowShift = rows.getOrPut(id) { RowShift(id) }

    fun forget(id: String) {
        rows.remove(id)
    }

    inner class RowShift(private val id: String) {
        private var index = -1
        var top = 0f
            private set
        var height = 0f
            private set

        /** How far from its place the row is drawn. */
        var shift by mutableFloatStateOf(0f)
        private var target = 0f
        private var glide: Job? = null

        fun placed(index: Int, top: Float, height: Float) {
            val moved = this.index >= 0 && this.index != index
            val from = this.top
            this.index = index
            this.top = top
            this.height = height
            if (moved) {
                // Drawn where it was in this very frame, and on its way from there.
                shift += from - top
                // The lifted one stays under the finger.
                if (lifted != id) glideTo(0f, again = true)
            }
        }

        fun hold() {
            glide?.cancel()
            target = Float.NaN
        }

        fun glideTo(to: Float, again: Boolean = false, whenThere: () -> Unit = {}) {
            if (target == to && !again) return
            glide?.cancel()
            target = to
            glide = scope.launch {
                animate(shift, to, animationSpec = spec) { value, _ -> shift = value }
                whenThere()
            }
        }
    }

    private fun placeOf(id: String) = items.filterNot { it.disabled }.indexOfFirst { it.id == id }

    /** Where each row is with the rows in [order]. */
    private fun tops(order: List<String>): Map<String, Float> {
        var y = 0f
        return order.associateWith { id -> y.also { y += row(id).height + gap } }
    }

    /** The finger went down [y] down the row [id]. */
    fun lift(id: String, y: Float) {
        row(id).hold()
        grip = y
        start = top + row(id).top + y
        finger = start
        place = placeOf(id)
        settling = null
        lifted = id
    }

    /** The finger is [y] down the place of the row [id]. */
    fun dragTo(id: String, y: Float) {
        if (lifted != id) return
        finger = top + row(id).top + y
        follow()
    }

    /** Has the lifted row under the finger, and the others make way for it. */
    fun follow() {
        val id = lifted ?: return
        if (placeOf(id) < 0) return
        val row = row(id)
        val last = row(items.last().id)
        val by = finger - grip - top - row.top
        row.shift = by.coerceIn(-row.top, (last.top + last.height - row.height - row.top).coerceAtLeast(-row.top))
        val at = row.top + row.shift
        // The place whose own middle the row's middle is closest to, whatever the rows' heights.
        val orders = items.filterNot { it.disabled }.indices.mapNotNull { to -> reordered(items, id, to)?.let { to to tops(it) } }
        val (next, tops) = orders.minByOrNull { (_, tops) -> abs(tops.getValue(id) - at) } ?: return
        if (next != place) {
            place = next
            onPlaceChange()
        }
        for (item in items) if (item.id != id) row(item.id).let { it.glideTo(tops.getValue(item.id) - it.top) }
    }

    /** The list is [y] down the window: while a page scrolls, the row stays under the finger. */
    fun positionedAt(y: Float) {
        top = y
        follow()
    }

    /**
     * What the page brings into view: [margin] past the lifted row, on the side the finger took it
     * to. Nothing within [slack] of where it was lifted, so that a row at an edge can be.
     */
    fun wantedInView(margin: Float, slack: Float): Rect? = lifted?.let { id ->
        val row = row(id)
        val above = row.top + row.shift
        val below = above + row.height
        when {
            finger < start - slack -> Rect(0f, above - margin, 1f, above)
            finger > start + slack -> Rect(0f, below, 1f, below + margin)
            else -> null
        }
    }

    /** The order the lifted row leaves behind, if it is a new one. */
    fun drop(id: String): List<String>? {
        if (lifted != id) return null
        val order = reordered(items, id, place)?.takeIf { place != placeOf(id) }
        if (order == null) {
            putBack()
            return null
        }
        lifted = null
        settling = id
        val before = items
        scope.launch {
            // The app answers with the new order, which has the rows glide to their places from
            // where they are.
            withFrameNanos {}
            withFrameNanos {}
            if (items.map { it.id } == before.map { it.id }) putBack() else row(id).glideTo(0f, again = true, whenThere = ::rest)
        }
        return order
    }

    fun putBack() {
        val id = (lifted ?: settling)?.takeIf { id -> items.any { it.id == id } }
        lifted = null
        settling = id
        for (item in items) row(item.id).glideTo(0f, whenThere = if (item.id == id) ::rest else ({}))
    }

    private fun rest() {
        settling = null
    }
}
