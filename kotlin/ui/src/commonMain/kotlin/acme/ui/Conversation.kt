package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import kotlin.math.max
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch

/**
 * Tells a [Message] whether it came into a [Conversation] the reader already has in front of
 * them, so that a screen reader is told of it, and not of the feed that was there. The feed itself
 * cannot say it: the messages a long feed composes as the reader scrolls back are not new.
 */
internal val LocalArrival = staticCompositionLocalOf { { false } }

/**
 * Scrollable feed for agent and user messages. While the reader is at the bottom, new and growing
 * messages keep the end in view; scrolling up lets go of it at once, and what arrives then does
 * not move what is being read. A control then leads back to the newest message.
 *
 * A short feed is its [content]. A long one gives [count], [renderItem] and [itemKey], and
 * composes only the messages near those in view.
 *
 * The feed scrolls by itself, in the height its parent gives it and never more than the window's.
 *
 * @param atBottom Whether the feed follows the newest message. Without one, it does while the
 *   reader is at the bottom.
 * @param onAtBottomChange Called with whether the feed is scrolled to its bottom, each time that
 *   changes, whatever [atBottom] says.
 * @param itemKey Names a message, so the feed knows it again when others come before it. Without
 *   one a message is known by its index, which is enough for a feed that only grows at its end.
 */
@Composable
fun Conversation(
    label: String,
    modifier: Modifier = Modifier,
    empty: String? = null,
    streaming: Boolean = false,
    atBottom: Boolean? = null,
    jumpToLatestLabel: String = LocalLabels.current.jumpToLatest,
    onJumpToLatest: (() -> Unit)? = null,
    onAtBottomChange: ((Boolean) -> Unit)? = null,
    count: Int? = null,
    itemKey: ((Int) -> String)? = null,
    renderItem: (@Composable (Int) -> Unit)? = null,
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    require((count == null) == (renderItem == null)) { "A long feed needs both count and renderItem." }
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    val reduced = LocalReducedMotion.current
    val scope = rememberCoroutineScope()
    val state = rememberLazyListState()
    val feed = remember(state) { Feed(state) }
    feed.wanted = atBottom
    val report by rememberUpdatedState(onAtBottomChange)
    val feedFocus = remember { FocusRequester() }
    var jumpFocused by remember { mutableStateOf(false) }

    // Row 0 is the newest message. What shows that more is coming is a row under it.
    val length = count ?: if (content != null) 1 else 0
    val busy = if (streaming) 1 else 0
    fun keyOf(index: Int) = if (renderItem == null) "" else itemKey?.invoke(index) ?: "$index"
    val newest = if (length > 0) keyOf(length - 1) else null
    // Said before the rows are composed, and by a message that is already there not heard again.
    feed.newestIs(newest)
    val rows = Triple(newest, length, busy)
    val before = remember { mutableStateOf(rows) }
    SideEffect {
        // The list keeps the row it was at, which a new one under it leaves above the end. Asked
        // for before it is laid out again, so that the end never goes out of view.
        if (before.value != rows) {
            before.value = rows
            if (feed.follows) state.requestScrollToItem(0)
        }
    }
    LaunchedEffect(feed) {
        withFrameNanos {}
        feed.shown = true
    }
    LaunchedEffect(feed) {
        snapshotFlow { feed.atEnd }.distinctUntilChanged().drop(1).collect { report?.invoke(it) }
    }
    LaunchedEffect(atBottom) { if (atBottom == true && !feed.atEnd) state.scrollToItem(0) }

    fun jump() {
        onJumpToLatest?.invoke()
        // The control goes away with the focus the keyboard gave it.
        if (jumpFocused) feedFocus.requestFocus()
        scope.launch {
            feed.jumping = true
            try {
                // Animated, a jump from far away would compose messages all the way.
                if (reduced || state.firstVisibleItemIndex > 2 * state.layoutInfo.visibleItemsInfo.size) {
                    state.scrollToItem(0)
                } else {
                    state.animateScrollToItem(0)
                }
            } finally {
                feed.jumping = false
            }
        }
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .withinWindow()
            .semantics {
                contentDescription = label
                isTraversalGroup = true
            }
            .focusRing(shape)
            .clip(shape)
            .background(colors.backgroundBase)
            .border(Border.widthThin, colors.borderDefault, shape),
        contentAlignment = Alignment.TopCenter,
    ) {
        if (length > 0 || streaming) {
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .onGloballyPositioned { feed.keepPlace() }
                    .onKeyEvent { event ->
                        if (event.type != KeyEventType.KeyDown) return@onKeyEvent false
                        val page = state.layoutInfo.viewportSize.height * 0.9f
                        // The list is laid out from its end, so forward is up.
                        when (event.key) {
                            Key.PageUp -> scope.launch { if (reduced) state.scrollBy(page) else state.animateScrollBy(page) }
                            Key.PageDown -> scope.launch { if (reduced) state.scrollBy(-page) else state.animateScrollBy(-page) }
                            Key.MoveHome -> scope.launch { state.scrollToItem(state.layoutInfo.totalItemsCount - 1, Int.MAX_VALUE) }
                            Key.MoveEnd -> scope.launch { state.scrollToItem(0) }
                            else -> return@onKeyEvent false
                        }
                        true
                    }
                    .focusRequester(feedFocus)
                    .focusable(),
                state = state,
                contentPadding = PaddingValues(Space.s4),
                reverseLayout = true,
                // A feed shorter than its height starts at the top.
                verticalArrangement = Arrangement.spacedBy(Space.s3, Alignment.Top),
            ) {
                if (streaming) {
                    item(key = StreamingRow, contentType = StreamingRow) {
                        Box(Modifier.fillMaxWidth()) { Spinner(size = SpinnerSize.Sm) }
                    }
                }
                items(count = length, key = { MessageRow + keyOf(length - 1 - it) }) { row ->
                    val index = length - 1 - row
                    val key = keyOf(index)
                    val isNew = remember(key) { { feed.isNew(key, short = renderItem == null) } }
                    val rowKey = MessageRow + key
                    // Null until it is laid out: a message that comes into view did not grow.
                    val height = remember { intArrayOf(-1) }
                    Column(
                        modifier = Modifier.fillMaxWidth().onSizeChanged { size ->
                            if (height[0] >= 0) feed.grew(rowKey, size.height - height[0])
                            height[0] = size.height
                        },
                        verticalArrangement = Arrangement.spacedBy(Space.s3),
                    ) {
                        CompositionLocalProvider(LocalArrival provides isNew) {
                            if (renderItem != null) renderItem(index) else content?.invoke(this)
                        }
                    }
                }
            }
        } else if (!empty.isNullOrBlank()) {
            BasicText(
                text = empty,
                modifier = Modifier.padding(horizontal = Space.s4, vertical = Space.s10),
                style = Typography.body.resolved(colors.textSecondary).copy(textAlign = TextAlign.Center),
            )
        }

        if (!feed.follows) {
            Button(
                label = jumpToLatestLabel,
                onClick = ::jump,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = Space.s3)
                    .onFocusChanged { jumpFocused = it.hasFocus },
                variant = ButtonVariant.Secondary,
                size = ControlSize.Sm,
                iconStart = IconName.ArrowDown,
            )
        }
    }
}

private const val StreamingRow = "streaming"
private const val MessageRow = "message:"

/**
 * Where the reader of a [Conversation] is. Its list is laid out from the end, so its first row is
 * the newest: at the end, a message that grows pushes the others up by itself.
 */
private class Feed(private val state: LazyListState) {
    /** What the app says of following the newest message, if it does. */
    var wanted by mutableStateOf<Boolean?>(null)
    var jumping by mutableStateOf(false)

    val atEnd: Boolean get() = !state.canScrollBackward
    val follows: Boolean get() = jumping || (wanted ?: atEnd)

    /** Whether the reader has the feed in front of them. */
    var shown = false
    private var newest: String? = null
    private var arrived: String? = null
    private var grown = 0

    fun newestIs(key: String?) {
        if (key != newest && shown) arrived = key
        newest = key
    }

    fun isNew(key: String, short: Boolean): Boolean = shown && (short || key == arrived)

    /** The message [key] is taller by [by] than in the layout before. */
    fun grew(key: String, by: Int) = Snapshot.withoutReadObservation {
        // The layout in effect is still the one before this message grew.
        if (state.layoutInfo.visibleItemsInfo.any { it.key == key }) grown += by
    }

    /**
     * The list keeps the lower edge of the last message in view where it is. A reader who let go
     * of the end reads from the top, so as much as the messages grew goes under the view instead.
     */
    fun keepPlace() = Snapshot.withoutReadObservation {
        val by = grown
        grown = 0
        when {
            by == 0 || jumping -> Unit
            !follows -> state.dispatchRawDelta(by.toFloat())
            !atEnd -> state.requestScrollToItem(0)
        }
    }
}

/** Gives what scrolls in it a height to scroll in where the page around it does not. */
@Composable
private fun Modifier.withinWindow(): Modifier {
    val window = LocalWindowInfo.current.containerSize.height
    return layout { measurable, constraints ->
        val most = if (constraints.hasBoundedHeight) constraints.maxHeight else max(window, constraints.minHeight)
        val placeable = measurable.measure(
            Constraints(constraints.minWidth, constraints.maxWidth, constraints.minHeight, most),
        )
        layout(placeable.width, placeable.height) { placeable.place(0, 0) }
    }
}
