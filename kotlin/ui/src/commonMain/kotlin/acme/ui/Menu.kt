package acme.ui

import acme.tokens.Input
import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Shadow
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEvent
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.changedToDownIgnoreConsumed
import androidx.compose.ui.input.pointer.isSecondaryPressed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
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
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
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
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.dismiss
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
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import androidx.compose.ui.window.PopupProperties
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

/** One entry of a [Menu]: an [Action] or a [Separator]. */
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
    val enabledItems = remember(items) { items.map { it is MenuItem.Action && it.enabled } }
    // A separator is no row to a screen reader, which counts the actions alone.
    val actionRows = remember(items) {
        var actions = 0
        items.map { if (it is MenuItem.Action) actions++ else null }
    }
    val initialFocus = remember(items) {
        initialFocusedIndex(
            enabled = enabledItems,
            selected = items.map { it is MenuItem.Action && it.selected },
        )
    }
    Box(modifier) {
        val context = triggerMode == MenuTriggerMode.Context
        val region = if (context) Modifier.contextRequests(label) { open = true } else Modifier
        Box(region) {
            val asTrigger = MenuTrigger(open, { open = it }, triggerFocus, contextLabel = if (context) label else null)
            CompositionLocalProvider(LocalMenuTrigger provides asTrigger) {
                trigger { if (!context) open = true }
            }
        }
        MenuList(
            label = label,
            open = open,
            onClose = close,
            enabledItems = enabledItems,
            initialFocus = initialFocus,
            align = align,
            width = if (open && longList(items.size) && LocalInput.current == Input.Pointer) menuWidth(items) else null,
            listModifier = Modifier.semantics {
                collectionInfo = CollectionInfo(rowCount = actionRows.count { it != null }, columnCount = 1)
            },
        ) { index, compact, rowModifier ->
            val actionRow = actionRows[index]
            val itemModifier = if (actionRow != null) {
                rowModifier.semantics {
                    collectionItemInfo = CollectionItemInfo(rowIndex = actionRow, rowSpan = 1, columnIndex = 0, columnSpan = 1)
                }
            } else {
                rowModifier
            }
            MenuEntry(items[index], compact, onChosen = close, modifier = itemModifier)
        }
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
internal suspend fun AwaitPointerEventScope.heldInPlace(): Boolean {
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
internal fun MenuList(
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
            // The rows reach into the sheet's padding, so their text lines up with the title
            // while their fill stays clear of the sheet's rounded corners. They give way to the
            // title when there are more than fit on the screen.
            LazyColumn(
                Modifier
                    .weight(1f, fill = false)
                    .reach(Space.s3)
                    .fillMaxWidth()
                    .then(listModifier),
                state = rememberMenuListState(initialFocus, LocalSizes.current.listRow),
            ) {
                items(enabledItems.size) { row(it, false, Modifier) }
            }
        }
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
    val colors = LocalColors.current
    val closeLabel = LocalLabels.current.close
    val gap = with(LocalDensity.current) { Space.s1.roundToPx() }
    val position = remember(align, gap) { MenuPosition(align, gap) }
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
    LaunchedEffect(Unit) {
        // A frame later: a popup takes the focus for itself as it appears, which would undo
        // a request made before.
        withFrameNanos {}
        focusedIndex?.let(focusRow) ?: popupFocus.requestFocus()
    }
    Popup(
        popupPositionProvider = position,
        onDismissRequest = onClose,
        // Focusable, so that Escape reaches it and a press outside closes it.
        properties = PopupProperties(focusable = true),
    ) {
        val surface = Modifier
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
                dismiss(label = closeLabel) { onClose(); true }
            }
            .focusRequester(popupFocus)
            .focusable()
            .onPreviewKeyEvent { event ->
                if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                if (event.key == Key.Escape) {
                    onClose()
                    return@onPreviewKeyEvent true
                }
                // Keep keyboard focus confined to the open menu/listbox until closed.
                if (event.key == Key.Tab) return@onPreviewKeyEvent true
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
            val widest = items.filterIsInstance<MenuItem.Action>().maxOfOrNull { item ->
                val parts = listOfNotNull(
                    item.icon?.let { icon.roundToPx() },
                    measurer.measure(item.label, label, maxLines = 1).size.width,
                    item.shortcut?.let { measurer.measure(it, shortcut).size.width },
                    if (item.selected) icon.roundToPx() else null,
                )
                parts.sum() + gap.roundToPx() * (parts.size - 1)
            } ?: 0
            (widest.toDp() + padding * 2).coerceAtLeast(min)
        }
    }
}

/** @param compact A popup's row, like a compact list row. Otherwise a full list row, for a sheet. */
@Composable
private fun MenuEntry(item: MenuItem, compact: Boolean, onChosen: () -> Unit, modifier: Modifier = Modifier) {
    when (item) {
        // In a sheet it starts and ends where the rows' text does.
        MenuItem.Separator -> Box(
            Modifier
                .fillMaxWidth()
                .padding(vertical = Space.s1, horizontal = if (compact) 0.dp else Space.s3)
                .height(Border.widthThin)
                .background(LocalColors.current.menuBorder),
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
 * @param checkbox With `option`, for a choice of a select of several: a check box, checked or not.
 */
@Composable
internal fun MenuRow(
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
    // Highlighted by the keys of a field that keeps the focus, as a Combobox's rows are.
    marked: Boolean = false,
    shortcut: String? = null,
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
    }
}

/**
 * Under the trigger, [gap] away from it, with the edges [align] names lined up. Above the
 * trigger when there is no room below it but there is above, and kept inside the window when
 * there is room on neither side. Never past the window's sides.
 */
internal class MenuPosition(private val align: MenuAlign, private val gap: Int) : PopupPositionProvider {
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
internal class MenuTrigger(
    val open: Boolean,
    val setOpen: (Boolean) -> Unit,
    val focusRequester: FocusRequester = FocusRequester(),
    val contextLabel: String? = null,
)

/** Set around a menu's trigger only, so the buttons inside the menu do not take it up. */
internal val LocalMenuTrigger = compositionLocalOf<MenuTrigger?> { null }
