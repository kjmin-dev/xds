package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Radius
import acme.tokens.Shadow
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEvent
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.changedToDownIgnoreConsumed
import androidx.compose.ui.input.pointer.isSecondaryPressed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collapse
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.dismiss
import androidx.compose.ui.semantics.expand
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import androidx.compose.ui.unit.round
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import androidx.compose.ui.window.PopupProperties
import kotlin.math.roundToInt
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.mapLatest
import kotlinx.coroutines.launch

/** One entry of a [Menu]: an [Action], a [Submenu] or a [Separator]. */
@Immutable
sealed interface MenuItem {
    /**
     * Something the menu offers to do.
     *
     * @param onSelect Called when the item is chosen. The menu closes itself.
     * @param icon Drawn before the label.
     * @param danger For an action that destroys something: drawn in the danger color.
     * @param enabled False shows the item, and pressing it does nothing.
     * @param selected Marks the current choice among the items with a check at the end of the
     *   row, so the choice does not depend on color. A screen reader says it as well.
     */
    @Immutable
    class Action(
        val label: String,
        val onSelect: () -> Unit,
        val icon: IconName? = null,
        val danger: Boolean = false,
        val enabled: Boolean = true,
        val selected: Boolean = false,
        val shortcut: String? = null,
    ) : MenuItem

    /**
     * More items under one name. With a pointer they open in a menu of their own beside the row; on
     * touch the sheet shows them in place of the others, with a way back. Any of them may be a
     * submenu again.
     *
     * @param icon Drawn before the label.
     * @param enabled False shows the item, and pressing it does nothing.
     */
    @Immutable
    class Submenu(
        val label: String,
        val items: List<MenuItem>,
        val icon: IconName? = null,
        val enabled: Boolean = true,
    ) : MenuItem

    /** A line between two groups of items. */
    data object Separator : MenuItem
}

/** The edge of the trigger a [Menu]'s popup lines up with. */
enum class MenuAlign { Start, End }

enum class MenuTriggerMode { Press, Context }

/**
 * A list of actions that opens from a control. With a pointer it is a popup under the trigger,
 * as wide as its longest row; on touch the same items are rows of a [BottomSheet] titled with
 * `label`. Choosing an item calls its `onSelect` and closes the menu. A press outside, Escape
 * and Back close it without choosing.
 *
 * @param label Names the menu for a screen reader. On touch it is also the sheet's title.
 * @param align The edge of the trigger the popup lines up with. The sheet spans the screen, so
 *   it does not follow it.
 * @param trigger The control that opens the menu, usually a [Button] or an [IconButton]. It is
 *   given the function that opens the menu, for its `onClick`. A Button or an IconButton also
 *   tells a screen reader that it opens a menu, and whether the menu is open.
 */
@Composable
fun Menu(
    label: String,
    items: List<MenuItem>,
    modifier: Modifier = Modifier,
    align: MenuAlign = MenuAlign.Start,
    trigger: @Composable (open: () -> Unit) -> Unit,
) {
    Menu(label, items, modifier, align, triggerMode = MenuTriggerMode.Press, trigger = trigger)
}

@Composable
fun Menu(
    label: String,
    items: List<MenuItem>,
    modifier: Modifier = Modifier,
    align: MenuAlign = MenuAlign.Start,
    triggerMode: MenuTriggerMode,
    trigger: @Composable (open: () -> Unit) -> Unit,
) {
    Menu(label, items, modifier, align, initiallyOpen = false, triggerMode = triggerMode, trigger = trigger)
}

/** @param initiallyOpen Starts with the menu open, for drawing it into an image. */
@Composable
internal fun Menu(
    label: String,
    items: List<MenuItem>,
    modifier: Modifier,
    align: MenuAlign,
    initiallyOpen: Boolean,
    triggerMode: MenuTriggerMode = MenuTriggerMode.Press,
    trigger: @Composable (open: () -> Unit) -> Unit,
) {
    var open by remember { mutableStateOf(initiallyOpen) }
    var wasOpen by remember { mutableStateOf(initiallyOpen) }
    val triggerFocus = remember { FocusRequester() }
    LaunchedEffect(open) {
        if (wasOpen && !open) runCatching { triggerFocus.requestFocus() }
        wasOpen = open
    }
    val close = { open = false }
    Box(modifier) {
        val context = triggerMode == MenuTriggerMode.Context
        val region = if (context) Modifier.contextRequests(label) { open = true } else Modifier
        Box(region) {
            val asTrigger = MenuTrigger(open, { open = it }, triggerFocus, contextLabel = if (context) label else null)
            CompositionLocalProvider(LocalMenuTrigger provides asTrigger) {
                trigger { if (!context) open = true }
            }
        }
        // The form goes with the sizes, as in a MenuList.
        if (LocalInput.current == Input.Touch) {
            MenuSheet(label, items, open, close)
        } else if (open) {
            MenuCascade(label, items, align, close)
        }
    }
}

/** What the items of a menu are to the keys and to a screen reader. */
@Immutable
private class MenuRows(val items: List<MenuItem>) {
    /** Whether the keys stop at each. */
    val enabled = items.map {
        when (it) {
            is MenuItem.Action -> it.enabled
            is MenuItem.Submenu -> it.enabled
            MenuItem.Separator -> false
        }
    }

    /** The one that has the focus as the menu opens. */
    val initialFocus = initialFocusedIndex(enabled, items.map { it is MenuItem.Action && it.selected })

    // A separator is no row to a screen reader, which counts the others alone.
    private val places = items.indices.runningFold(0) { rows, index ->
        if (items[index] == MenuItem.Separator) rows else rows + 1
    }

    val listModifier = Modifier.semantics {
        collectionInfo = CollectionInfo(rowCount = places.last(), columnCount = 1)
    }

    fun rowModifier(index: Int): Modifier = if (items[index] == MenuItem.Separator) {
        Modifier
    } else {
        Modifier.semantics {
            collectionItemInfo =
                CollectionItemInfo(rowIndex = places[index], rowSpan = 1, columnIndex = 0, columnSpan = 1)
        }
    }
}

/** The items that a menu shows after the steps of [path], each the place of a submenu in the one before. */
@Immutable
private class MenuLevel(val label: String, val items: List<MenuItem>, val path: List<Int>)

/** As far along [path] as the items still go: the app may take one away while its own are shown. */
private fun menuLevel(label: String, items: List<MenuItem>, path: List<Int>): MenuLevel =
    path.fold(MenuLevel(label, items, emptyList())) { level, index ->
        val item = level.items.getOrNull(index) as? MenuItem.Submenu ?: return level
        MenuLevel(item.label, item.items, level.path + index)
    }

/**
 * A [Menu] on touch: a sheet, which shows the items of a submenu in place of its own. Back and Escape
 * go back first, and close it from its first items.
 */
@Composable
private fun MenuSheet(label: String, items: List<MenuItem>, open: Boolean, onClose: () -> Unit) {
    var path by remember { mutableStateOf(emptyList<Int>()) }
    // The row that the last step back came from.
    var left by remember { mutableStateOf<Int?>(null) }
    LaunchedEffect(open) {
        if (open) {
            path = emptyList()
            left = null
        }
    }
    val level = remember(label, items, path) { menuLevel(label, items, path) }
    val rows = remember(level) { MenuRows(level.items) }
    val back = {
        left = level.path.lastOrNull()
        path = level.path.dropLast(1)
    }
    val titleFocus = remember { FocusRequester() }
    val leftFocus = remember { FocusRequester() }
    var depth by remember { mutableStateOf(0) }
    LaunchedEffect(level.path.size) {
        val before = depth
        depth = level.path.size
        if (!open || depth == before) return@LaunchedEffect
        // A screen reader follows the focus: to the title as the items of a row come, and to that
        // row as they go. A frame later the list has drawn it.
        withFrameNanos {}
        runCatching { (if (depth > before) titleFocus else leftFocus).requestFocus() }
    }
    BottomSheetContainer(
        open = open,
        onDismiss = onClose,
        title = level.label,
        tall = false,
        onBack = if (level.path.isEmpty()) null else back,
        titleFocus = titleFocus,
    ) {
        Column(Modifier.weight(1f, fill = false)) {
            if (level.path.isNotEmpty()) {
                val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
                Column(Modifier.reach(Space.s3).fillMaxWidth()) {
                    MenuRow(
                        label = LocalLabels.current.back,
                        onClick = back,
                        compact = false,
                        icon = if (rtl) IconName.ChevronRight else IconName.ChevronLeft,
                    )
                    MenuSeparator(compact = false)
                }
            }
            // Another list, which starts at its own top.
            key(level.path) {
                MenuSheetRows(rows.enabled.size, left ?: rows.initialFocus, rows.listModifier, Modifier.weight(1f, fill = false)) { index ->
                    // The row itself takes no focus from a finger's hand, so what is around it does.
                    val returned = if (index == left) Modifier.focusRequester(leftFocus).focusable() else Modifier
                    MenuEntry(
                        item = rows.items[index],
                        compact = false,
                        onChosen = onClose,
                        onOpen = {
                            left = null
                            path = level.path + index
                        },
                        modifier = returned.then(rows.rowModifier(index)),
                    )
                }
            }
        }
    }
}

/** A submenu that is open: the place of its row in the menu before it, and how far down that is. */
private class OpenSubmenu(val index: Int, val rowTop: Int, val focusFirst: Boolean)

// How long the pointer rests on a row before its submenu opens, and how long it may rest on its way
// to one that is open, over the other rows, before that closes.
private const val HoverMillis = 200L
private const val RestMillis = 300L

/**
 * The submenus that are open in a [MenuCascade], each opened from a row of the one before it, and what
 * the pointer does to them. A menu is known by its depth: 0 is the menu itself.
 */
@Stable
private class Cascade(private val scope: CoroutineScope) {
    val open = mutableStateListOf<OpenSubmenu>()

    /** Where each menu is in the popup that holds them all, from the last layout. */
    var bounds = emptyList<IntRect>()

    val surfaces = mutableMapOf<Int, LayoutCoordinates>()
    val rows = mutableMapOf<Pair<Int, Int>, LayoutCoordinates>()

    var pointer by mutableStateOf(Offset.Unspecified)
    private var restingOn: Pair<Int, Int>? = null
    private var resting: Job? = null

    fun isOpen(depth: Int, index: Int): Boolean = open.getOrNull(depth)?.index == index

    /** Opens the submenu of a row, in place of what is open beside its menu. */
    fun show(depth: Int, index: Int, focusFirst: Boolean) {
        resting?.cancel()
        if (isOpen(depth, index)) return
        val surface = surfaces[depth]?.takeIf { it.isAttached } ?: return
        val row = rows[depth to index]?.takeIf { it.isAttached } ?: return
        close(depth + 1)
        open.add(OpenSubmenu(index, surface.localPositionOf(row, Offset.Zero).y.roundToInt(), focusFirst))
    }

    /** Closes the menu at [depth] and those that opened from it. */
    fun close(depth: Int) {
        resting?.cancel()
        if (open.size >= depth) open.removeRange(depth - 1, open.size)
    }

    /** The pointer comes to a row: it opens the row's submenu, or closes the one of another row. */
    fun enter(depth: Int, index: Int, opens: Boolean) {
        resting?.cancel()
        if (isOpen(depth, index) || (!opens && open.size <= depth)) return
        restingOn = depth to index
        resting = scope.launch {
            if (open.size > depth) turnedAway(depth + 1) else delay(HoverMillis)
            if (opens) show(depth, index, focusFirst = false) else close(depth + 1)
        }
    }

    fun leave(depth: Int, index: Int) {
        if (restingOn == depth to index) resting?.cancel()
    }

    /**
     * Returns once the pointer is not on its way to the menu at [depth]: it rests, or it goes
     * outside the triangle between where it is now and the side of that menu. So it crosses the rows
     * in between without closing the menu.
     */
    @OptIn(ExperimentalCoroutinesApi::class)
    private suspend fun turnedAway(depth: Int) {
        val from = pointer
        val target = bounds.getOrNull(depth) ?: return
        snapshotFlow { pointer }
            .mapLatest { if (it == from || isBetween(it, from, target)) delay(RestMillis) }
            .first()
    }
}

/** Whether [point] is in the triangle from [from] to the side of [target] that faces it. */
private fun isBetween(point: Offset, from: Offset, target: IntRect): Boolean {
    val side = if (from.x <= target.center.x) target.left.toFloat() else target.right.toFloat()
    // How far along the way it is, by which the triangle has opened.
    val along = (point.x - from.x) / (side - from.x).let { if (it == 0f) return true else it }
    val top = from.y + (target.top - from.y) * along
    val bottom = from.y + (target.bottom - from.y) * along
    return along in 0f..1f && point.y in top..bottom
}

/**
 * A [Menu] with a pointer: a popup under the trigger, and a submenu beside its row. One popup holds
 * them all, so that the keys and the pointer go from one to another as they do inside a menu.
 */
@Composable
private fun MenuCascade(label: String, items: List<MenuItem>, align: MenuAlign, onClose: () -> Unit) {
    val gap = with(LocalDensity.current) { Space.s1.roundToPx() }
    val scope = rememberCoroutineScope()
    val cascade = remember { Cascade(scope) }
    // As far as the items still go.
    val levels = (0..cascade.open.size)
        .map { depth -> menuLevel(label, items, cascade.open.take(depth).map { it.index }) }
        .distinctBy { it.path.size }
    val close by rememberUpdatedState(onClose)
    val position = remember(align, gap) { CascadePosition(MenuPosition(align, gap), inset = gap) }
    val inputMode = LocalInputModeManager.current
    Popup(
        popupPositionProvider = position,
        onDismissRequest = onClose,
        // Focusable, so that Escape reaches it and a press outside closes it.
        properties = PopupProperties(focusable = true),
    ) {
        Layout(
            content = {
                for ((depth, level) in levels.withIndex()) {
                    val opened = cascade.open.getOrNull(depth - 1)
                    // A submenu of another row is another menu.
                    key(depth, opened?.index) {
                        val rows = remember(level.items) { MenuRows(level.items) }
                        MenuSurface(
                            label = level.label,
                            width = if (longList(level.items.size)) menuWidth(level.items) else null,
                            listModifier = rows.listModifier,
                            enabledItems = rows.enabled,
                            initialFocus = when {
                                opened == null -> rows.initialFocus
                                opened.focusFirst -> rows.enabled.indexOf(true).takeIf { it >= 0 }
                                else -> null
                            },
                            onDismiss = { if (depth == 0) close() else cascade.close(depth) },
                            modifier = Modifier.onPlaced { cascade.surfaces[depth] = it },
                            openIndex = cascade.open.getOrNull(depth)?.index,
                            onSideways = { onward, index ->
                                if (!onward) {
                                    if (depth > 0) cascade.close(depth)
                                } else if (index != null && level.items[index] is MenuItem.Submenu) {
                                    cascade.show(depth, index, focusFirst = true)
                                }
                            },
                        ) { index, rowModifier ->
                            val item = level.items[index]
                            val submenu = item is MenuItem.Submenu && item.enabled
                            MenuEntry(
                                item = item,
                                compact = true,
                                onChosen = close,
                                // With a key it opens on its first row, and a press lights none.
                                onOpen = { cascade.show(depth, index, focusFirst = inputMode.inputMode == InputMode.Keyboard) },
                                onCollapse = { cascade.close(depth + 1) },
                                open = cascade.isOpen(depth, index),
                                modifier = rowModifier
                                    .then(rows.rowModifier(index))
                                    .onPlaced { cascade.rows[depth to index] = it }
                                    .hovers(
                                        onEnter = { cascade.enter(depth, index, submenu) },
                                        onExit = { cascade.leave(depth, index) },
                                    ),
                            )
                        }
                    }
                }
            },
            modifier = Modifier.pointerInput(Unit) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent(PointerEventPass.Initial)
                        val at = event.changes.first().position
                        cascade.pointer = at
                        // Between the menus, which is outside them all to the person.
                        val outside = cascade.bounds.none { it.contains(at.round()) }
                        if (event.type == PointerEventType.Press && outside) close()
                    }
                }
            },
        ) { measurables, constraints ->
            val menus = measurables.map { it.measure(constraints.copy(minWidth = 0, minHeight = 0)) }
            val bounds = position.arrange(
                sizes = menus.map { IntSize(it.width, it.height) },
                rowTops = cascade.open.map { it.rowTop },
            )
            cascade.bounds = bounds
            layout(bounds.maxOf { it.right }, bounds.maxOf { it.bottom }) {
                menus.forEachIndexed { index, menu -> menu.place(bounds[index].topLeft) }
            }
        }
    }
}

/** Calls [onEnter] as the pointer comes to what it is on, and [onExit] as it leaves. */
@Composable
private fun Modifier.hovers(onEnter: () -> Unit, onExit: () -> Unit): Modifier {
    val entered by rememberUpdatedState(onEnter)
    val left by rememberUpdatedState(onExit)
    return pointerInput(Unit) {
        awaitPointerEventScope {
            while (true) {
                val event = awaitPointerEvent(PointerEventPass.Initial)
                if (event.type == PointerEventType.Enter) entered()
                if (event.type == PointerEventType.Exit) left()
            }
        }
    }
}

/**
 * Places the menus of a [MenuCascade]: the first where [menu] puts it, and each submenu beside the one
 * before it, its first item at the height of its row. That is on the end side, or on the other where
 * it has more room, and inside the window. The popup is as large as they all are together.
 *
 * @param inset From the edge of a menu to its rows. A submenu covers that much of the one before it,
 *   and starts that much above its row.
 */
private class CascadePosition(private val menu: MenuPosition, private val inset: Int) : PopupPositionProvider {
    /** What the window last told, which a submenu needs and a menu of its own does not. */
    private var place by mutableStateOf<Place?>(null)
    private var menuSize = IntSize.Zero

    /** Where the menu is in the popup, which starts further left or up where a submenu does. */
    private var menuInPopup = IntOffset.Zero

    private data class Place(val anchor: IntRect, val window: IntSize, val direction: LayoutDirection)

    override fun calculatePosition(
        anchorBounds: IntRect,
        windowSize: IntSize,
        layoutDirection: LayoutDirection,
        popupContentSize: IntSize,
    ): IntOffset {
        place = Place(anchorBounds, windowSize, layoutDirection)
        return menu.calculatePosition(anchorBounds, windowSize, layoutDirection, menuSize) - menuInPopup
    }

    /** The bounds of the menus in the popup, from their [sizes] and where the row of each submenu is. */
    fun arrange(sizes: List<IntSize>, rowTops: List<Int>): List<IntRect> {
        menuSize = sizes.first()
        // Not read for a menu alone, which is then laid out once.
        val place = if (sizes.size > 1) place else null
        if (place == null) {
            menuInPopup = IntOffset.Zero
            return sizes.take(1).map { IntRect(IntOffset.Zero, it) } + sizes.drop(1).map { IntRect.Zero }
        }
        val window = place.window
        val bounds = mutableListOf(
            IntRect(menu.calculatePosition(place.anchor, window, place.direction, menuSize), menuSize),
        )
        for ((index, size) in sizes.drop(1).withIndex()) {
            val before = bounds.last()
            val right = before.right - inset
            val left = before.left + inset - size.width
            val fitsRight = right + size.width <= window.width
            val fitsLeft = left >= 0
            val onRight = when {
                fitsRight != fitsLeft -> fitsRight
                fitsRight -> place.direction == LayoutDirection.Ltr
                else -> window.width - right >= before.left + inset
            }
            val at = IntOffset(
                (if (onRight) right else left).coerceIn(0, (window.width - size.width).coerceAtLeast(0)),
                (before.top + rowTops[index] - inset).coerceIn(0, (window.height - size.height).coerceAtLeast(0)),
            )
            bounds += IntRect(at, size)
        }
        val corner = IntOffset(bounds.minOf { it.left }, bounds.minOf { it.top })
        menuInPopup = bounds.first().topLeft - corner
        return bounds.map { it.translate(-corner) }
    }
}

/**
 * Makes what it is on the region of a context menu: the secondary button of a mouse, a long press
 * of a finger or a pen, and Shift+F10 or the context menu key while the focus is inside it call
 * [request]. The region is not a control of its own, so this is no `clickable`: it takes no
 * focus and no press, and draws no state over what it holds.
 *
 * @param label Names the long press a screen reader offers.
 */
@Composable
private fun Modifier.contextRequests(label: String, request: () -> Unit): Modifier {
    val haptics = LocalHapticFeedback.current
    return this
        .semantics { onLongClick(label) { request(); true } }
        // Keys come up here from whatever has the focus inside the region.
        .onKeyEvent { event -> event.asksForContextMenu().also { if (it) request() } }
        .pointerInput(Unit) {
            awaitEachGesture {
                // On the way down, before a button in the region takes the press. Not
                // `awaitFirstDown`, which on the desktop waits for a mouse's primary button alone.
                var event: PointerEvent
                do {
                    event = awaitPointerEvent(PointerEventPass.Initial)
                } while (!event.changes.all { it.changedToDownIgnoreConsumed() })
                val asked = if (event.changes.first().type == PointerType.Mouse) {
                    // Holding a mouse's primary button is a slow click of what is under it.
                    event.buttons.isSecondaryPressed.also { secondary ->
                        if (secondary) event.changes.forEach { it.consume() }
                    }
                } else {
                    heldInPlace().also { if (it) haptics.performHapticFeedback(HapticFeedbackType.LongPress) }
                }
                if (asked) {
                    request()
                    // The rest of the gesture went into the request: a button in the region does
                    // not take the release for a press of its own.
                    do {
                        val rest = awaitPointerEvent(PointerEventPass.Initial)
                        rest.changes.forEach { it.consume() }
                    } while (rest.changes.any { it.pressed })
                }
            }
        }
}

/**
 * Whether the pointers that are down stay down, and where they are, for as long as a long press
 * takes. Watched after everything else has seen each event, and consuming nothing, so a shorter
 * press is still the press of what is under it and a drag is still a scroll.
 */
suspend fun AwaitPointerEventScope.heldInPlace(): Boolean {
    val slop = viewConfiguration.touchSlop
    var moved = Offset.Zero
    return withTimeoutOrNull(viewConfiguration.longPressTimeoutMillis) {
        while (true) {
            val event = awaitPointerEvent(PointerEventPass.Final)
            moved += event.changes.first().positionChange()
            if (event.changes.any { !it.pressed } || moved.getDistance() > slop) break
        }
    } == null
}

/** Shift+F10 or the context menu key, as the web's context regions take them. */
private fun KeyEvent.asksForContextMenu(): Boolean =
    type == KeyEventType.KeyDown && !isCtrlPressed && !isAltPressed && !isMetaPressed &&
        (key == contextMenuKey || (isShiftPressed && key == Key.F10))

// From this many rows on, only the rows in view are composed: composing hundreds at once is a wait
// that is felt as the list opens.
private const val LongList = 50

// How many rows stay in view above the one a list opens on, which show that there are more.
private const val RowsAbove = 2

/**
 * The list of a [Menu], and of anything else that opens a list the way a menu does, such as a
 * [Select]. With a pointer it is a popup under the box it is composed in; on touch it is a
 * [BottomSheet] titled with [label]. A press outside, Escape and Back call [onClose]. Long lists
 * scroll in either form, and open where [initialFocus] is in view.
 *
 * @param enabledItems Whether the keys stop at each row, which also says how many rows there are.
 * @param initialFocus The row that has the focus as the popup opens, and that the sheet opens on.
 * @param width The popup's width, which waits to open while it is zero, as that of a field is
 *   before its first layout. Without it the popup is as wide as its longest row, which a
 *   [longList] cannot tell from the rows in view: it always needs one.
 * @param listModifier Goes on what holds the rows, in either form, for what a screen reader is
 *   told about the list as a whole.
 * @param row Draws the row of an index, and puts the modifier it is given on it. Told whether it is
 *   one of the popup's compact rows or of the sheet's full ones.
 */
@Composable
fun MenuList(
    label: String,
    open: Boolean,
    onClose: () -> Unit,
    enabledItems: List<Boolean>,
    initialFocus: Int?,
    align: MenuAlign = MenuAlign.Start,
    width: Dp? = null,
    listModifier: Modifier = Modifier,
    row: @Composable (index: Int, compact: Boolean, modifier: Modifier) -> Unit,
) {
    // The form goes with the sizes: rows sized for a finger are never squeezed into a popup.
    if (LocalInput.current == Input.Pointer) {
        // Rows laid out in no width wrap to other heights than the ones the list then has, which
        // would leave it scrolled past the row it opens on.
        if (open && width != 0.dp) {
            MenuPopup(label, align, width, listModifier, enabledItems, initialFocus, onClose) { index, rowModifier ->
                row(index, true, rowModifier)
            }
        }
    } else {
        BottomSheet(open = open, onDismiss = onClose, title = label) {
            MenuSheetRows(enabledItems.size, initialFocus, listModifier, Modifier.weight(1f, fill = false)) {
                row(it, false, Modifier)
            }
        }
    }
}

/** The rows of a menu in a sheet, which opens on row [initial]. */
@Composable
private fun MenuSheetRows(
    count: Int,
    initial: Int?,
    listModifier: Modifier,
    modifier: Modifier,
    row: @Composable (index: Int) -> Unit,
) {
    // The rows reach into the sheet's padding, so their text lines up with the title while their
    // fill stays clear of the sheet's rounded corners. They give way to the title when there are
    // more than fit on the screen.
    LazyColumn(
        modifier
            .reach(Space.s3)
            .fillMaxWidth()
            .then(listModifier),
        state = rememberMenuListState(initial, LocalSizes.current.listRow),
    ) {
        items(count) { row(it) }
    }
}

/** Whether the popup of a [MenuList] of [count] rows composes only the ones in view, as a sheet always does. */
private fun longList(count: Int): Boolean = count >= LongList

/** Opens a list on [initial], under a few rows of [rowHeight], in the first frame it draws. */
@Composable
private fun rememberMenuListState(initial: Int?, rowHeight: Dp): LazyListState {
    val above = with(LocalDensity.current) { (rowHeight * RowsAbove).roundToPx() }
    // An offset past the start of the first rows is brought back to it, so a list opened on one of
    // those is not scrolled at all.
    return rememberLazyListState(initial ?: 0, -above)
}

/** Scrolls no further than it takes to show row [index], and returns once the row is composed. */
private suspend fun LazyListState.reveal(index: Int) {
    // The list opens where it should: until its first layout no row is in view, which does not mean
    // that it has to scroll.
    val shown = snapshotFlow { layoutInfo.visibleItemsInfo }.first { it.isNotEmpty() }
    if (shown.none { it.index == index }) {
        val last = shown.lastOrNull()
        // A row below comes in at the bottom, as far as the height of the last row in view tells:
        // the focus brings the rest of a taller one into view.
        val above = if (last != null && index > last.index) {
            layoutInfo.viewportSize.height - layoutInfo.beforeContentPadding - layoutInfo.afterContentPadding - last.size
        } else {
            0
        }
        scrollToItem(index, -above.coerceAtLeast(0))
    }
    snapshotFlow { layoutInfo.visibleItemsInfo.any { it.index == index } }.first { it }
}

@Composable
private fun MenuPopup(
    label: String,
    align: MenuAlign,
    width: Dp?,
    listModifier: Modifier,
    enabledItems: List<Boolean>,
    initialFocus: Int?,
    onClose: () -> Unit,
    row: @Composable (index: Int, modifier: Modifier) -> Unit,
) {
    val gap = with(LocalDensity.current) { Space.s1.roundToPx() }
    val position = remember(align, gap) { MenuPosition(align, gap) }
    Popup(
        popupPositionProvider = position,
        onDismissRequest = onClose,
        // Focusable, so that Escape reaches it and a press outside closes it.
        properties = PopupProperties(focusable = true),
    ) {
        MenuSurface(label, width, listModifier, enabledItems, initialFocus, onClose, row = row)
    }
}

/**
 * A menu in a popup: its surface, its rows, and the keys that move over them.
 *
 * @param onDismiss Called for Escape, and for the action a screen reader offers in its place.
 * @param openIndex The row whose submenu is open. The keys are in that one then, and as it closes the
 *   focus comes back to the row.
 * @param onSideways Called for Left and Right with whether the key points onward, which is Right where
 *   text runs from left to right, and the row the focus is on. Without it the keys are not taken.
 */
@Composable
private fun MenuSurface(
    label: String,
    width: Dp?,
    listModifier: Modifier,
    enabledItems: List<Boolean>,
    initialFocus: Int?,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    openIndex: Int? = null,
    onSideways: ((onward: Boolean, index: Int?) -> Unit)? = null,
    row: @Composable (index: Int, modifier: Modifier) -> Unit,
) {
    val colors = LocalColors.current
    val closeLabel = LocalLabels.current.close
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val shape = RoundedCornerShape(Radius.md)
    val long = longList(enabledItems.size)
    val list = rememberMenuListState(initialFocus, LocalSizes.current.listRowCompact)
    val popupFocus = remember { FocusRequester() }
    val requesters = remember { mutableMapOf<Int, FocusRequester>() }
    val requester = { index: Int -> requesters.getOrPut(index) { FocusRequester() } }
    var focusedIndex by remember(enabledItems.size) { mutableStateOf(initialFocus) }
    val scope = rememberCoroutineScope()
    var moving by remember { mutableStateOf<Job?>(null) }
    // `focusedIndex` is where the keys have got to, and in a long list the focus follows it once
    // the row is there to take it. The next key counts from the index, so keys pressed faster than
    // the list scrolls each move by a row.
    val focusRow = { index: Int ->
        focusedIndex = index
        if (long) {
            moving?.cancel()
            moving = scope.launch {
                list.reveal(index)
                requester(index).requestFocus()
            }
        } else {
            requester(index).requestFocus()
        }
    }
    // Run once on open so toggling checkboxes in a multi-select does not jump focus back to the
    // first selected item.
    LaunchedEffect(openIndex) {
        if (openIndex != null) {
            focusedIndex = openIndex
            return@LaunchedEffect
        }
        // A frame later: a popup takes the focus for itself as it appears, which would undo
        // a request made before.
        withFrameNanos {}
        focusedIndex?.let(focusRow) ?: popupFocus.requestFocus()
    }
    val surface = modifier
        .then(
            if (width != null) {
                Modifier.width(width)
            } else {
                Modifier.widthIn(min = MenuMinWidth).width(IntrinsicSize.Max)
            },
        )
        .shadow(Shadow.raised, shape)
        .background(colors.menuBackground, shape)
        .border(Border.widthThin, colors.menuBorder, shape)
        .semantics {
            paneTitle = label
            dismiss(label = closeLabel) { onDismiss(); true }
        }
        .focusRequester(popupFocus)
        .focusable()
        .onPreviewKeyEvent { event ->
            if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
            if (event.key == Key.Escape) {
                onDismiss()
                return@onPreviewKeyEvent true
            }
            // Keep keyboard focus confined to the open menu/listbox until closed.
            if (event.key == Key.Tab) return@onPreviewKeyEvent true
            if (onSideways != null && (event.key == Key.DirectionRight || event.key == Key.DirectionLeft)) {
                val onward = (event.key == Key.DirectionRight) != rtl
                val first = enabledItems.indexOf(true)
                // Into a submenu that the pointer opened, which has lit none of its rows.
                if (onward && focusedIndex == null && first >= 0) focusRow(first) else onSideways(onward, focusedIndex)
                return@onPreviewKeyEvent true
            }
            val step = when (event.key) {
                Key.DirectionDown -> FocusStep.Next
                Key.DirectionUp -> FocusStep.Previous
                Key.MoveHome -> FocusStep.First
                Key.MoveEnd -> FocusStep.Last
                else -> return@onPreviewKeyEvent false
            }
            focusRow(moveEnabledIndex(focusedIndex, enabledItems, step) ?: return@onPreviewKeyEvent false)
            true
        }
    val focusTarget = { index: Int ->
        if (enabledItems[index]) {
            Modifier
                .focusRequester(requester(index))
                // Not on the way to another row, which the keys have already counted.
                .onFocusChanged { if (it.isFocused && moving?.isActive != true) focusedIndex = index }
        } else {
            Modifier
        }
    }
    // The rows' padding is inside the outline, so the outline stays put while they scroll.
    if (long) {
        LazyColumn(surface.then(listModifier), state = list, contentPadding = PaddingValues(Space.s1)) {
            items(enabledItems.size) { row(it, focusTarget(it)) }
        }
    } else {
        Column(
            surface
                .verticalScroll(rememberScrollState())
                .padding(Space.s1)
                .then(listModifier),
        ) {
            repeat(enabledItems.size) { row(it, focusTarget(it)) }
        }
    }
}

// Four times `space.12`: wide enough that a menu of short words does not look like a stack of
// chips. Beyond that it is as wide as its longest row.
private val MenuMinWidth: Dp
    @Composable get() = Space.s12 * 4

/**
 * The width of a popup of [items] as wide as its longest row. The rows of a short menu tell it
 * themselves; a [longList] composes only some of them, so this adds up what a compact [MenuRow]
 * draws.
 */
@Composable
private fun menuWidth(items: List<MenuItem>): Dp {
    val measurer = rememberTextMeasurer(cacheSize = 0)
    val label = Typography.detail.resolved(Color.Unspecified)
    val shortcut = Typography.footnote.resolved(Color.Unspecified).mono()
    val icon = LocalSizes.current.iconSm
    val gap = Space.s2
    val padding = Space.s2 + Space.s1
    val min = MenuMinWidth
    val density = LocalDensity.current
    return remember(items, measurer, label, shortcut, icon, gap, padding, min, density) {
        with(density) {
            fun textWidth(text: String) = measurer.measure(text, label, maxLines = 1).size.width
            val widest = items.maxOfOrNull { item ->
                val parts = when (item) {
                    is MenuItem.Action -> listOfNotNull(
                        item.icon?.let { icon.roundToPx() },
                        textWidth(item.label),
                        item.shortcut?.let { measurer.measure(it, shortcut).size.width },
                        if (item.selected) icon.roundToPx() else null,
                    )
                    // With its chevron.
                    is MenuItem.Submenu ->
                        listOfNotNull(item.icon?.let { icon.roundToPx() }, textWidth(item.label), icon.roundToPx())
                    MenuItem.Separator -> listOf(0)
                }
                parts.sum() + gap.roundToPx() * (parts.size - 1)
            } ?: 0
            (widest.toDp() + padding * 2).coerceAtLeast(min)
        }
    }
}

/** @param compact In a popup. In a sheet it starts and ends where the rows' text does. */
@Composable
private fun MenuSeparator(compact: Boolean) {
    Box(
        Modifier
            .fillMaxWidth()
            .padding(vertical = Space.s1, horizontal = if (compact) 0.dp else Space.s3)
            .height(Border.widthThin)
            .background(LocalColors.current.menuBorder),
    )
}

/**
 * @param compact A popup's row, like a compact list row. Otherwise a full list row, for a sheet.
 * @param onOpen Shows the items of a submenu, and [onCollapse] takes them away.
 * @param open Whether they are shown beside the row.
 */
@Composable
private fun MenuEntry(
    item: MenuItem,
    compact: Boolean,
    onChosen: () -> Unit,
    onOpen: () -> Unit,
    modifier: Modifier = Modifier,
    onCollapse: () -> Unit = {},
    open: Boolean = false,
) {
    when (item) {
        MenuItem.Separator -> MenuSeparator(compact)
        is MenuItem.Submenu -> MenuRow(
            label = item.label,
            onClick = onOpen,
            compact = compact,
            // A screen reader calls it collapsed or expanded, as it does the control that opens a menu.
            modifier = modifier.semantics {
                if (item.enabled) {
                    if (open) collapse { onCollapse(); true } else expand { onOpen(); true }
                }
            },
            icon = item.icon,
            enabled = item.enabled,
            marked = open,
            opensMore = true,
        )
        is MenuItem.Action -> MenuRow(
            label = item.label,
            onClick = {
                item.onSelect()
                onChosen()
            },
            compact = compact,
            modifier = modifier,
            icon = item.icon,
            danger = item.danger,
            enabled = item.enabled,
            selected = item.selected,
            shortcut = item.shortcut,
        )
    }
}

/**
 * One row of a [MenuList].
 *
 * @param compact A popup's row, like a compact list row. Otherwise a full list row, for a sheet.
 * @param description A second line under the label, in the secondary color.
 * @param selected Marks the current choice with a check at the end of the row, so the choice
 *   does not depend on color. A screen reader says it as well.
 * @param option For a choice in a list, such as a [Select]'s: a screen reader hears whether it is
 *   selected, rather than that it is a button.
 * @param opensMore Ends the row with a chevron, for one that shows more rows.
 * @param checkbox With `option`, for a choice of a select of several: a check box, checked or not.
 */
@Composable
fun MenuRow(
    label: String,
    onClick: () -> Unit,
    compact: Boolean,
    modifier: Modifier = Modifier,
    icon: IconName? = null,
    description: String? = null,
    danger: Boolean = false,
    enabled: Boolean = true,
    selected: Boolean = false,
    option: Boolean = false,
    checkbox: Boolean = false,
    // Highlighted by the keys of a field that keeps the focus, as a Combobox's rows are, or while
    // what it opened is open.
    marked: Boolean = false,
    shortcut: String? = null,
    opensMore: Boolean = false,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val interactions = remember { MutableInteractionSource() }
    val hovered by interactions.collectIsHoveredAsState()
    val pressed by interactions.collectIsPressedAsState()
    val focused by interactions.collectIsFocusedAsState()
    // The keyboard moves the same highlight as the pointer. It is a fill rather than a ring,
    // which would stick out of the menu.
    val highlighted = marked || hovered || (focused && LocalInputModeManager.current.inputMode == InputMode.Keyboard)
    val fill = when {
        !enabled -> Color.Transparent
        // One token for both: a neutral fill would not carry the danger text in dark mode.
        danger && (pressed || highlighted) -> colors.menuDangerBackgroundHover
        pressed -> colors.menuItemBackgroundPressed
        highlighted -> colors.menuItemBackgroundHover
        else -> Color.Transparent
    }
    // Recolored, not faded, like a disabled button. Disabled and danger take the icon along.
    val text = when {
        !enabled -> colors.menuTextDisabled
        danger -> colors.menuDangerText
        else -> colors.menuText
    }
    val iconColor = if (enabled && !danger) colors.menuIcon else text
    val iconSize = if (compact) IconSize.Sm else IconSize.Md

    Row(
        modifier = modifier
            .fillMaxWidth()
            // A minimum, not a height: the label may grow with the system's text size.
            .heightIn(min = if (compact) sizes.listRowCompact else sizes.listRow)
            .background(fill, RoundedCornerShape(if (compact) Radius.sm else Radius.md))
            .then(
                if (option && checkbox) {
                    Modifier.toggleable(
                        value = selected,
                        interactionSource = interactions,
                        indication = null,
                        enabled = enabled,
                        role = Role.Checkbox,
                        onValueChange = { onClick() },
                    )
                } else if (option) {
                    Modifier.selectable(
                        selected = selected,
                        interactionSource = interactions,
                        indication = null,
                        enabled = enabled,
                        onClick = onClick,
                    )
                } else {
                    Modifier
                        .semantics { if (selected) this.selected = true }
                        .clickable(
                            interactionSource = interactions,
                            // No ripple or overlay: the pressed and hover colors are tokens.
                            indication = null,
                            enabled = enabled,
                            role = Role.Button,
                            onClick = onClick,
                        )
                },
            )
            .padding(
                horizontal = if (compact) Space.s2 else Space.s3,
                vertical = if (compact) Space.s1 else Space.s2,
            ),
        horizontalArrangement = Arrangement.spacedBy(if (compact) Space.s2 else Space.s3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) Icon(icon, size = iconSize, color = iconColor)
        Column(Modifier.weight(1f)) {
            BasicText(
                text = label,
                style = (if (compact) Typography.detail else Typography.body).resolved(text),
                overflow = TextOverflow.Ellipsis,
                maxLines = 1,
            )
            if (description != null) {
                BasicText(
                    text = description,
                    style = (if (compact) Typography.footnote else Typography.detail)
                        .resolved(if (enabled) colors.textSecondary else colors.menuTextDisabled),
                )
            }
        }
        if (compact && shortcut != null) {
            BasicText(shortcut, style = Typography.footnote.resolved(text).mono())
        }
        // A mark, so the current choice does not depend on color.
        if (selected) Icon(IconName.Check, size = iconSize, color = text)
        if (opensMore) Icon(IconName.ChevronRight, size = IconSize.Sm, color = iconColor, directional = true)
    }
}

/**
 * Under the trigger, [gap] away from it, with the edges [align] names lined up. Above the
 * trigger when there is no room below it but there is above, and kept inside the window when
 * there is room on neither side. Never past the window's sides.
 */
class MenuPosition(private val align: MenuAlign, private val gap: Int) : PopupPositionProvider {
    override fun calculatePosition(
        anchorBounds: IntRect,
        windowSize: IntSize,
        layoutDirection: LayoutDirection,
        popupContentSize: IntSize,
    ): IntOffset {
        val leftEdges = (align == MenuAlign.Start) == (layoutDirection == LayoutDirection.Ltr)
        val x = if (leftEdges) anchorBounds.left else anchorBounds.right - popupContentSize.width
        val below = anchorBounds.bottom + gap
        val above = anchorBounds.top - gap - popupContentSize.height
        val y = if (below + popupContentSize.height > windowSize.height && above >= 0) above else below
        return IntOffset(
            x.coerceIn(0, (windowSize.width - popupContentSize.width).coerceAtLeast(0)),
            y.coerceIn(0, (windowSize.height - popupContentSize.height).coerceAtLeast(0)),
        )
    }
}

/** Widens what it is on by [by] at both sides, into the padding of what holds it. */
private fun Modifier.reach(by: Dp): Modifier = layout { measurable, constraints ->
    val reach = by.roundToPx()
    val placeable = measurable.measure(constraints.offset(horizontal = 2 * reach))
    layout(placeable.width - 2 * reach, placeable.height) { placeable.place(-reach, 0) }
}

/**
 * What a [Menu] or [Popover] tells the button that opens it: open state, toggle, and focus restore handle.
 *
 * @param contextLabel Set by a menu that opens on a context request rather than a press: the name
 *   of the long press the button offers a screen reader, which has no secondary button.
 */
class MenuTrigger(
    val open: Boolean,
    val setOpen: (Boolean) -> Unit,
    val focusRequester: FocusRequester = FocusRequester(),
    val contextLabel: String? = null,
)

/** Set around a menu's trigger only, so the buttons inside the menu do not take it up. */
val LocalMenuTrigger = compositionLocalOf<MenuTrigger?> { null }
