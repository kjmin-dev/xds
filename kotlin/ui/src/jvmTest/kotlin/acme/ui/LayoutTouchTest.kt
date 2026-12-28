package acme.ui

import acme.tokens.DefaultTheme
import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Mode
import acme.tokens.MotionPreference
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.click
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

@OptIn(ExperimentalTestApi::class)
class LayoutTouchTest {
    private fun ComposeUiTest.show(
        input: Input = Input.Touch,
        direction: LayoutDirection = LayoutDirection.Ltr,
        content: @Composable () -> Unit,
    ) = setContent {
        AcmeTheme(Mode.Light, input, motion = MotionPreference.Reduced) {
            CompositionLocalProvider(LocalLayoutDirection provides direction) { content() }
        }
    }

    private fun hasPane(title: String) = SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, title)

    @Composable
    private fun Shell(
        width: Dp,
        sizeClass: AppShellSizeClass = AppShellSizeClass.Auto,
        tabBar: (@Composable () -> Unit)? = { Text("Tabs") },
        drawerOpen: Boolean = false,
        onDrawerOpenChange: ((Boolean) -> Unit)? = null,
        onSizeClassChange: (AppShellSizeClass) -> Unit = {},
    ) = Box(Modifier.width(width).height(500.dp)) {
        AppShell(
            title = "Inbox",
            sidebar = { Text("Side") },
            navigationRail = { Text("Rail") },
            tabBar = tabBar,
            drawerOpen = drawerOpen,
            sizeClass = sizeClass,
            onDrawerOpenChange = onDrawerOpenChange,
            onSizeClassChange = onSizeClassChange,
        ) {
            var count by remember { mutableIntStateOf(0) }
            Button("Count $count", { count++ })
        }
    }

    // behavior: AppShell.adaptsToWidth
    @Test
    fun theShellShowsTheNavigationItsOwnWidthHasRoomForAndKeepsTheContent() = runComposeUiTest {
        var width by mutableStateOf(400.dp)
        var given by mutableStateOf(AppShellSizeClass.Auto)
        val reported = mutableListOf<AppShellSizeClass>()
        show { Shell(width, given, onSizeClassChange = { reported += it }) }
        fun shown() = listOf("Tabs", "Rail", "Side").filter { onNodeWithText(it).isThere() }
        assertEquals(listOf("Tabs"), shown())
        onNodeWithText("Count 0").performClick()

        width = 700.dp
        waitForIdle()
        assertEquals(listOf("Rail"), shown())
        width = 900.dp
        waitForIdle()
        assertEquals(listOf("Side"), shown())
        onNodeWithText("Count 1").assertExists()
        assertEquals(listOf(AppShellSizeClass.Compact, AppShellSizeClass.Medium, AppShellSizeClass.Expanded), reported)

        given = AppShellSizeClass.Compact
        waitForIdle()
        assertEquals(listOf("Tabs"), shown())
    }

    private fun androidx.compose.ui.test.SemanticsNodeInteraction.isThere() =
        runCatching { assertExists() }.isSuccess

    // behavior: AppShell.drawerIsModal
    @Test
    fun theDrawerTakesTheFocusAndClosesWithEscapeAndAPressOutside() = runComposeUiTest {
        var open by mutableStateOf(false)
        show(Input.Pointer) { Shell(400.dp, tabBar = null, drawerOpen = open, onDrawerOpenChange = { open = it }) }
        onNodeWithText("Side").assertDoesNotExist()
        val menu = onNode(hasContentDescription("Navigation") and SemanticsMatcher.keyIsDefined(SemanticsActions.OnClick))
        menu.performSemanticsAction(SemanticsActions.RequestFocus)
        menu.performClick()
        waitForIdle()
        onNodeWithText("Side").assertExists()
        onNode(hasPane("Navigation")).assertIsFocused().performKeyInput { pressKey(Key.Escape) }
        waitForIdle()
        assertEquals(false, open)
        onNodeWithText("Side").assertDoesNotExist()
        // Back where it was opened from.
        menu.assertIsFocused()

        open = true
        waitForIdle()
        // A press on the drawer does not close it, one beside it does.
        onNode(hasPane("Navigation")).performTouchInput { click(center) }
        assertEquals(true, open)
        onNode(hasPane("Navigation")).performTouchInput { click(Offset(width + 40f, 200f)) }
        waitForIdle()
        assertEquals(false, open)
    }

    // behavior: Dialog.staysOnPressOutside
    @Test
    fun aPressOutsideClosesADialogUnlessItIsToldToStay() {
        for (stays in listOf(false, true)) runComposeUiTest {
            var closed = 0
            show(Input.Pointer) {
                Dialog(open = true, onClose = { closed++ }, title = "Rename", dismissOnPressOutside = !stays) {
                    Text("Inside")
                }
            }
            waitForIdle()
            val dialog = onNode(hasPane("Rename"))
            dialog.performTouchInput { click(center) }
            assertEquals(0, closed)
            dialog.performTouchInput { click(Offset(center.x, -8f)) }
            waitForIdle()
            assertEquals(if (stays) 0 else 1, closed)
            // Escape and Back come from the window, which a test has none of; they ask as this does.
            dialog.performSemanticsAction(SemanticsActions.Dismiss)
            waitForIdle()
            assertEquals(if (stays) 1 else 2, closed)
        }
    }

    private val pictures = listOf(
        LightboxItem("a", alt = "First", caption = "One"),
        LightboxItem("b", alt = "Second"),
        LightboxItem("c", alt = "Third"),
    )

    // behavior: Lightbox.navigates
    @Test
    fun theControlsTheArrowKeysAndASwipeGoThroughTheItemsAndStopAtTheEnds() {
        for (direction in LayoutDirection.entries) runComposeUiTest {
            var index by mutableStateOf(0)
            var open by mutableStateOf(true)
            show(Input.Pointer, direction) {
                Lightbox(open, pictures, index = index, onIndexChange = { index = it }, onOpenChange = { open = it })
            }
            val forward = if (direction == LayoutDirection.Ltr) Key.DirectionRight else Key.DirectionLeft
            waitForIdle()
            onNodeWithContentDescription("Previous slide").assertIsNotEnabled()
            onNodeWithContentDescription("Next slide").performClick()
            waitForIdle()
            assertEquals(1, index)
            onNode(hasPane("Second")).performKeyInput { pressKey(forward) }
            waitForIdle()
            assertEquals(2, index)
            onNodeWithContentDescription("Next slide").assertIsNotEnabled()
            onNode(hasPane("Third")).performKeyInput { pressKey(forward) }
            waitForIdle()
            assertEquals(2, index)

            val picture = onNode(hasContentDescription("Third") and SemanticsMatcher.keyIsDefined(SemanticsProperties.Role))
            picture.performTouchInput {
                val way = if (direction == LayoutDirection.Ltr) 300f else -300f
                down(center)
                repeat(10) { moveBy(Offset(way / 10, 0f)) }
                up()
            }
            waitForIdle()
            assertEquals(1, index)
            onNode(hasPane("Second")).performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals(false, open)
        }
    }

    @Test
    fun theZoomControlEnlargesThePictureUntilTheNextOne() = runComposeUiTest {
        var index by mutableStateOf(0)
        show { Lightbox(true, pictures, index = index, onIndexChange = { index = it }) }
        fun mark() = onNode(hasPane(pictures[index].alt)).captureToImage().toPixelMap().let { map ->
            (0 until map.width).count { x -> map[x, map.height / 2] != DefaultTheme.light.backgroundBase }
        }
        val whole = mark()
        onNodeWithText("Zoom").performClick()
        waitForIdle()
        assertTrue(mark() >= whole)
        val selected = SemanticsMatcher("is on") { node ->
            node.config.getOrNull(SemanticsProperties.Selected) == true ||
                node.config.getOrNull(SemanticsProperties.ToggleableState) == androidx.compose.ui.state.ToggleableState.On
        }
        onNode(selected).assertExists()
        onNodeWithContentDescription("Next slide").performClick()
        waitForIdle()
        onNode(selected).assertDoesNotExist()
    }

    private fun ComposeUiTest.pull(by: Float) {
        onNodeWithTag("list").performTouchInput {
            down(Offset(centerX, 20f))
            repeat(10) { moveBy(Offset(0f, by / 10)) }
            up()
        }
        waitForIdle()
    }

    // behavior: PullToRefresh.refreshesPastThreshold
    @Test
    fun lettingGoPastTheThresholdRefreshesOnceAndBeforeItNothing() {
        for (scrolls in listOf(true, false)) runComposeUiTest {
            var refreshing by mutableStateOf(false)
            var asked = 0
            show {
                PullToRefresh(refreshing, { asked++; refreshing = true }, Modifier.size(300.dp, 400.dp).testTag("list")) {
                    if (scrolls) {
                        LazyColumn(Modifier.fillMaxSize()) { items(50) { Text("Row $it", Modifier.height(40.dp)) } }
                    } else {
                        Text("Nothing here")
                    }
                }
            }
            pull(40f)
            assertEquals(0, asked)
            pull(160f)
            assertEquals(1, asked)
            // Under way: not asked for again, and said to a screen reader.
            pull(160f)
            assertEquals(1, asked)
            onNodeWithContentDescription("Refresh").assertExists()
            refreshing = false
            waitForIdle()
            onNodeWithContentDescription("Refresh").performSemanticsAction(SemanticsActions.OnClick)
            assertEquals(2, asked)
        }
    }

    @Test
    fun aPullThatStartsFurtherDownOnlyScrolls() = runComposeUiTest {
        var asked = 0
        show {
            PullToRefresh(false, { asked++ }, Modifier.size(300.dp, 400.dp).testTag("list")) {
                LazyColumn(Modifier.fillMaxSize(), rememberLazyListState(1)) {
                    items(50) { Text("Row $it", Modifier.height(40.dp)) }
                }
            }
        }
        pull(300f)
        assertEquals(0, asked)
        onNodeWithText("Row 0").assertExists()
        pull(300f)
        assertEquals(1, asked)
    }

    private val rows = listOf(
        SortableListItem("a", "Alpha"),
        SortableListItem("b", "Beta"),
        SortableListItem("c", "Gamma", disabled = true),
        SortableListItem("d", "Delta"),
    )

    @Test
    fun aDisabledItemKeepsItsPlace() {
        assertEquals(listOf("b", "d", "c", "a"), reordered(rows, "a", 2))
        assertEquals(listOf("b", "a", "c", "d"), reordered(rows, "b", 0))
        assertNull(reordered(rows, "c", 0))
        assertNull(reordered(rows, "a", 3))
    }

    private fun ComposeUiTest.showList(items: () -> List<SortableListItem>, onReorder: (List<String>) -> Unit) = show(Input.Pointer) {
        Box(Modifier.width(320.dp)) { SortableList("Order", items(), onReorder = onReorder) }
    }

    private fun ComposeUiTest.topOf(text: String) = onNodeWithText(text).getUnclippedBoundsInRoot().top.value

    // behavior: SortableList.dragsToReorder
    @Test
    fun aRowFollowsTheFingerAndIsPutWhereItIsLeft() = runComposeUiTest {
        var items by mutableStateOf(rows)
        val orders = mutableListOf<List<String>>()
        showList({ items }) { order ->
            orders += order
            items = order.map { id -> items.first { it.id == id } }
        }
        val alpha = topOf("Alpha")
        val beta = topOf("Beta")
        val pitch = beta - alpha
        val x = 20f
        onRoot().performTouchInput {
            down(Offset(x, alpha + 8))
            repeat(12) { moveBy(Offset(0f, pitch / 10)) }
        }
        waitForIdle()
        // Under the finger, and Beta has made way.
        assertTrue(topOf("Alpha") > alpha + pitch * 0.7f, "${topOf("Alpha")}")
        assertEquals(alpha, topOf("Beta"), 1f)
        assertTrue(orders.isEmpty())
        onRoot().performTouchInput { up() }
        waitForIdle()
        assertEquals(listOf(listOf("b", "a", "c", "d")), orders)
        assertEquals(beta, topOf("Alpha"), 1f)

        // Escape puts it back.
        onRoot().performTouchInput {
            down(Offset(x, alpha + 8))
            repeat(12) { moveBy(Offset(0f, pitch / 10)) }
        }
        waitForIdle()
        assertTrue(topOf("Beta") > alpha + pitch * 0.7f)
        onRoot().performKeyInput { pressKey(Key.Escape) }
        onRoot().performTouchInput { up() }
        waitForIdle()
        assertEquals(1, orders.size)
        assertEquals(alpha, topOf("Beta"), 1f)
    }

    @Test
    fun aRowGoesBackWhenTheAppKeepsTheOrder() = runComposeUiTest {
        var asked = 0
        showList({ rows }) { asked++ }
        val alpha = topOf("Alpha")
        val pitch = topOf("Beta") - alpha
        onRoot().performTouchInput {
            down(Offset(20f, alpha + 8))
            repeat(12) { moveBy(Offset(0f, pitch / 10)) }
            up()
        }
        waitForIdle()
        assertEquals(1, asked)
        assertEquals(alpha, topOf("Alpha"), 1f)
        assertEquals(alpha + pitch, topOf("Beta"), 1f)
    }

    @Test
    fun aDragOfOneFastMoveIsAsLongAsTheFingersWay() = runComposeUiTest {
        val orders = mutableListOf<List<String>>()
        showList({ rows }) { orders += it }
        val alpha = topOf("Alpha")
        val beta = topOf("Beta")
        onRoot().performTouchInput {
            down(Offset(20f, alpha + 8))
            moveBy(Offset(0f, beta - alpha))
        }
        waitForIdle()
        assertEquals(beta, topOf("Alpha"), 1f)
        onRoot().performTouchInput { up() }
        waitForIdle()
        assertEquals(listOf(listOf("b", "a", "c", "d")), orders)
    }

    /** A list of twenty rows under 200 dp of something else, in a page 400 dp high. */
    private fun ComposeUiTest.showPage(page: ScrollState, onReorder: (List<String>) -> Unit) = show(Input.Pointer) {
        val items = remember { List(20) { SortableListItem("$it", "Row $it") } }
        Column(Modifier.size(320.dp, 400.dp).verticalScroll(page)) {
            Box(Modifier.height(200.dp))
            SortableList("Order", items, onReorder = onReorder)
        }
    }

    @Test
    fun liftingARowLeavesThePageAndTheRowWhereTheyAre() = runComposeUiTest {
        val page = ScrollState(0)
        val orders = mutableListOf<List<String>>()
        showPage(page) { orders += it }
        val top = topOf("Row 1")
        onRoot().performTouchInput {
            down(Offset(20f, top + 8))
            moveBy(Offset(0f, 20f))
        }
        waitForIdle()
        assertEquals(0, page.value)
        assertEquals(top, topOf("Row 1"), 21f)
        onRoot().performTouchInput { up() }
        waitForIdle()
        assertTrue(orders.isEmpty(), "$orders")
    }

    @Test
    fun aRowAtTheEdgeOfThePageIsLiftedWithoutScrollingIt() = runComposeUiTest {
        val page = ScrollState(300)
        val orders = mutableListOf<List<String>>()
        showPage(page) { orders += it }
        val first = topOf("Row 0")
        val pitch = topOf("Row 1") - first
        val gap = 8f
        // The last row that is whole in view ends where the page does.
        val row = ((400 + gap - first) / pitch).toInt() - 1
        runOnIdle { page.dispatchRawDelta(first + (row + 1) * pitch - gap - 400) }
        val before = page.value
        val top = topOf("Row $row")
        onRoot().performMouseInput {
            moveTo(Offset(20f, top + 8))
            press()
            moveBy(Offset(0f, -2f))
        }
        waitForIdle()
        assertEquals(before, page.value)
        assertEquals(top, topOf("Row $row"), 3f)
        onRoot().performMouseInput { release() }
        waitForIdle()
        assertTrue(orders.isEmpty(), "$orders")
    }

    @Test
    fun aRowHeldAtTheEdgeOfThePageScrollsItToTheEndOfTheList() = runComposeUiTest {
        val page = ScrollState(0)
        val orders = mutableListOf<List<String>>()
        showPage(page) { orders += it }
        val top = topOf("Row 1")
        onRoot().performTouchInput {
            down(Offset(20f, top + 8))
            repeat(10) { moveBy(Offset(0f, (390 - top - 8) / 10)) }
        }
        waitForIdle()
        assertEquals(page.maxValue, page.value)
        onRoot().performTouchInput { up() }
        waitForIdle()
        assertEquals(listOf("0") + (2..19).map { "$it" } + "1", orders.single())
    }

    private val movable = listOf("a" to "Alpha", "b" to "Beta", "c" to "Gamma", "d" to "Delta").map { (id, label) ->
        SortableListItem(id, label)
    }

    /** Has the finger lift the row [label] and take it [by] along the list. */
    private fun ComposeUiTest.lift(label: String, by: Float) {
        val top = topOf(label)
        onRoot().performTouchInput {
            down(Offset(20f, top + 8))
            repeat(10) { moveBy(Offset(0f, by / 10)) }
        }
        waitForIdle()
    }

    @Test
    fun aDragEndsAsNoOtherRowIsLeftToMovePast() {
        val pair = movable.take(2)
        for (left in listOf(pair.take(1), listOf(pair[0], pair[1].copy(disabled = true)))) runComposeUiTest {
            var items by mutableStateOf(pair)
            val orders = mutableListOf<List<String>>()
            showList({ items }) { orders += it }
            val alpha = topOf("Alpha")
            lift("Alpha", topOf("Beta") - alpha)
            items = left
            waitForIdle()
            assertEquals(alpha, topOf("Alpha"), 1f)
            onRoot().performTouchInput { up() }
            waitForIdle()
            assertEquals(alpha, topOf("Alpha"), 1f)
            assertTrue(orders.isEmpty())
        }
    }

    @Test
    fun aRowTakenAwayInADragComesBackInItsPlace() = runComposeUiTest {
        var items by mutableStateOf(movable)
        showList({ items }) {}
        val alpha = topOf("Alpha")
        val beta = topOf("Beta")
        lift("Alpha", beta - alpha)
        items = movable.drop(1)
        waitForIdle()
        onRoot().performTouchInput { up() }
        items = movable
        waitForIdle()
        assertEquals(alpha, topOf("Alpha"), 1f)
        assertEquals(beta, topOf("Beta"), 1f)
    }

    @Test
    fun aHeldRowStaysUnderTheFingerAsOneAboveItGoes() = runComposeUiTest {
        var items by mutableStateOf(movable)
        val orders = mutableListOf<List<String>>()
        showList({ items }) { orders += it }
        val alpha = topOf("Alpha")
        val beta = topOf("Beta")
        lift("Delta", beta - topOf("Delta"))
        items = movable.drop(1)
        waitForIdle()
        assertEquals(beta, topOf("Delta"), 1f)
        // The others are where they will be if it is left there.
        assertEquals(alpha, topOf("Beta"), 1f)
        assertEquals(beta + (beta - alpha), topOf("Gamma"), 1f)
        onRoot().performTouchInput { up() }
        waitForIdle()
        assertEquals(listOf(listOf("b", "d", "c")), orders)
    }

    // behavior: SortableList.movesWithButtons
    @Test
    fun theButtonsNameTheirItemMoveItAndKeepTheFocus() = runComposeUiTest {
        var items by mutableStateOf(rows)
        showList({ items }) { order -> items = order.map { id -> items.first { it.id == id } } }
        onNodeWithContentDescription("Move up, Alpha").assertIsNotEnabled()
        onNodeWithContentDescription("Move down, Gamma").assertIsNotEnabled()
        val down = onNodeWithContentDescription("Move down, Alpha")
        down.performSemanticsAction(SemanticsActions.RequestFocus)
        down.performKeyInput { pressKey(Key.Enter) }
        waitForIdle()
        assertEquals(listOf("b", "a", "c", "d"), items.map { it.id })
        down.assertIsFocused()
        // Past the disabled one to the end, where the button it was moved with goes off.
        down.performKeyInput { pressKey(Key.Enter) }
        waitForIdle()
        assertEquals(listOf("b", "d", "c", "a"), items.map { it.id })
        down.assertIsNotEnabled()
        onNodeWithContentDescription("Move up, Alpha").assertIsFocused()
    }

    private fun ComposeUiTest.showRow(direction: LayoutDirection = LayoutDirection.Ltr, onAction: (String) -> Unit) =
        show(direction = direction) {
            Box(Modifier.width(320.dp).testTag("row")) {
                SwipeableRow(
                    "Message from Ada",
                    leadingActions = listOf(SwipeAction("read", "Read")),
                    trailingActions = listOf(SwipeAction("delete", "Delete", IconName.Trash, SwipeActionTone.Danger)),
                    onAction = onAction,
                ) { Text("Ada", Modifier.testTag("content")) }
            }
        }

    private fun ComposeUiTest.leftOf(tag: String) =
        onNodeWithTag(tag, useUnmergedTree = true).getUnclippedBoundsInRoot().left.value

    // behavior: SwipeableRow.followsFinger
    @Test
    fun theRowMovesWithTheFingerAndStaysOpenPastHalfway() {
        for (direction in LayoutDirection.entries) runComposeUiTest {
            // Toward the side reading starts, over the trailing actions.
            val way = if (direction == LayoutDirection.Ltr) -1f else 1f
            val done = mutableListOf<String>()
            showRow(direction) { done += it }
            val rest = leftOf("content")
            onNodeWithTag("row").performTouchInput {
                down(center)
                repeat(10) { moveBy(Offset(way * 5, 0f), delayMillis = 60) }
            }
            waitForIdle()
            val held = (leftOf("content") - rest) * way
            assertTrue(held > 20f && held <= 50f, "$held")
            onNodeWithTag("row").performTouchInput {
                repeat(8) { moveBy(Offset(way * 5, 0f), delayMillis = 60) }
                advanceEventTime(300)
                up()
            }
            waitForIdle()
            assertTrue((leftOf("content") - rest) * way > 40f)
            onNodeWithText("Delete").performClick()
            waitForIdle()
            assertEquals(listOf("delete"), done)
            assertEquals(rest, leftOf("content"), 1f)

            // Not halfway: it closes.
            onNodeWithTag("row").performTouchInput {
                down(center)
                repeat(10) { moveBy(Offset(way * 3, 0f), delayMillis = 60) }
                advanceEventTime(300)
                up()
            }
            waitForIdle()
            assertEquals(rest, leftOf("content"), 1f)
        }
    }

    // behavior: SwipeableRow.offersActionsWithoutSwipe
    @Test
    fun assistiveTechnologyHasTheActionsOfAClosedRow() = runComposeUiTest {
        val done = mutableListOf<String>()
        showRow { done += it }
        val row = onNodeWithContentDescription("Message from Ada").fetchSemanticsNode()
        val actions = row.config[SemanticsActions.CustomActions]
        assertEquals(listOf("Read", "Delete"), actions.map { it.label })
        runOnIdle { actions.last().action() }
        waitForIdle()
        assertEquals(listOf("delete"), done)
        // Behind the closed row they are not there a second time.
        onNodeWithText("Delete").assertDoesNotExist()
    }

    private val steps = listOf(
        TourStep("one", "Search", "Find anything.", target = "search"),
        TourStep("two", "Compose", "Write to someone.", target = "compose"),
        TourStep("three", "Done", "That is all."),
    )

    // behavior: Tour.pointsAtTarget
    @Test
    fun theCardIsBesideTheTargetWhichIsLitAndScrolledIntoView() = runComposeUiTest {
        var step by mutableStateOf(0)
        var pressed = 0
        show {
            Column(Modifier.size(500.dp, 600.dp).verticalScroll(rememberScrollState())) {
                Box(Modifier.offset(x = 40.dp).size(120.dp, 40.dp).tourTarget("search").clickable { pressed++ })
                Box(Modifier.height(1500.dp))
                Box(Modifier.size(120.dp, 40.dp).tourTarget("compose").testTag("compose"))
            }
            Tour(true, steps, currentStep = step, onStepChange = { step = it })
        }
        waitForIdle()
        val card = onNode(hasPane("Search, Step 1 of 3")).getUnclippedBoundsInRoot()
        // In line with the lit part, which is a little larger than the target.
        assertEquals(36f, card.left.value, 1f)
        assertTrue(card.top.value in 40f..60f, "${card.top}")
        // The page under it is dimmed and takes no press.
        onNode(hasPane("Search, Step 1 of 3")).performTouchInput { click(Offset(24f, 20f - card.top.value)) }
        assertEquals(0, pressed)

        step = 1
        waitForIdle()
        val target = onNodeWithTag("compose").getUnclippedBoundsInRoot()
        assertTrue(target.bottom.value <= 601f, "${target.bottom}")
        val second = onNode(hasPane("Compose, Step 2 of 3")).getUnclippedBoundsInRoot()
        val distance = minOf(
            kotlin.math.abs(second.top.value - target.bottom.value),
            kotlin.math.abs(target.top.value - second.bottom.value),
        )
        assertTrue(distance < 20f, "$distance")

        // Without a target it is in the middle.
        step = 2
        waitForIdle()
        val middle = onNode(hasPane("Done, Step 3 of 3")).getUnclippedBoundsInRoot()
        assertEquals(1024f, (middle.left + middle.right).value, 2f)
    }

    @Test
    fun aTourThatStartsWithTheScreenScrollsToItsFirstTarget() = runComposeUiTest {
        show {
            Column(Modifier.size(500.dp, 600.dp).verticalScroll(rememberScrollState())) {
                Box(Modifier.height(1500.dp))
                Box(Modifier.size(120.dp, 40.dp).tourTarget("search").testTag("search"))
                Box(Modifier.height(1500.dp))
            }
            Tour(true, steps)
        }
        waitForIdle()
        val target = onNodeWithTag("search").getUnclippedBoundsInRoot()
        assertTrue(target.top.value >= -1f && target.bottom.value <= 601f, "${target.top} to ${target.bottom}")
    }

    // behavior: Tour.movesFocus
    @Test
    fun theFocusGoesToTheCardWithEachStepAndBackWhenTheTourEnds() = runComposeUiTest {
        var open by mutableStateOf(false)
        var step by mutableStateOf(0)
        show(Input.Pointer) {
            Column {
                Button("Start", { open = true })
                Tour(open, steps, currentStep = step, onStepChange = { step = it }, onOpenChange = { open = it })
            }
        }
        val start = onNodeWithText("Start")
        start.performSemanticsAction(SemanticsActions.RequestFocus)
        start.performClick()
        waitForIdle()
        onNode(hasPane("Search, Step 1 of 3")).assertIsFocused()
        onNodeWithText("Next").performSemanticsAction(SemanticsActions.RequestFocus)
        onNodeWithText("Next").performClick()
        waitForIdle()
        onNode(hasPane("Compose, Step 2 of 3")).assertIsFocused().performKeyInput { pressKey(Key.Escape) }
        waitForIdle()
        assertEquals(false, open)
        start.assertIsFocused()
    }

    private val sizes = listOf(
        WheelOption("s", "Small"),
        WheelOption("m", "Medium", disabled = true),
        WheelOption("l", "Large"),
        WheelOption("x", "Extra large"),
    )

    private class Picked(value: String) {
        var value by mutableStateOf(value)
        var keeps = false
        val reported = mutableListOf<String>()
    }

    private fun ComposeUiTest.showWheel(picked: Picked, enabled: Boolean = true) = show {
        Box(Modifier.width(300.dp)) {
            WheelPicker("Size", sizes, picked.value, Modifier.testTag("wheel"), enabled = enabled) {
                picked.reported += it
                if (!picked.keeps) picked.value = it
            }
        }
    }

    private fun ComposeUiTest.drag(by: Float) {
        onNodeWithTag("wheel").performTouchInput {
            down(center)
            repeat(10) { moveBy(Offset(0f, by / 10), delayMillis = 40) }
            advanceEventTime(300)
            up()
        }
        waitForIdle()
    }

    /** The colors of the row in the middle, which tell one option from another. */
    private fun ComposeUiTest.middleRow(): List<Int> = onNodeWithTag("wheel").captureToImage().toPixelMap().let { map ->
        val middle = map.height / 2 + 10
        (middle - 14..middle + 14).flatMap { y -> (0 until map.width).map { map[it, y].hashCode() } }
    }

    // behavior: WheelPicker.settlesOnOption
    @Test
    fun theWheelSettlesOnAnOptionThatCanBeChosenAndReportsItOnce() = runComposeUiTest {
        val picked = Picked("s")
        showWheel(picked)
        // Not quite one option on, which is the disabled one: it goes on to the next.
        drag(-60f)
        assertEquals(listOf("l"), picked.reported)
        onNode(hasStateDescription("Large")).assertExists()

        // An app that keeps its value has the wheel back at it.
        val large = middleRow()
        picked.keeps = true
        drag(-60f)
        assertEquals(listOf("l", "x"), picked.reported)
        assertEquals(large, middleRow())
    }

    @Test
    fun aLargerTextHasTheRoomItNeedsAndTheWheelSettlesAsBefore() = runComposeUiTest {
        val picked = Picked("l")
        var scale by mutableStateOf(1f)
        show {
            CompositionLocalProvider(LocalDensity provides Density(1f, scale)) {
                WheelPicker("Size", sizes, picked.value, Modifier.width(300.dp).testTag("wheel")) {
                    picked.reported += it
                    picked.value = it
                }
            }
        }
        fun row() = onNodeWithTag("wheel").fetchSemanticsNode().let { it.size.height } / 5f
        val before = row()
        scale = 3f
        waitForIdle()
        // A line of the text, which is three times as high.
        assertTrue(row() >= before + 40, "$before, ${row()}")
        assertTrue(picked.reported.isEmpty())
        drag(-row() * 0.9f)
        assertEquals(listOf("x"), picked.reported)
        val settled = middleRow()
        // Where an option chosen by the app is: in the middle, and not beside it.
        picked.value = "l"
        waitForIdle()
        picked.value = "x"
        waitForIdle()
        assertEquals(settled, middleRow())
    }

    // behavior: WheelPicker.followsValue
    @Test
    fun theWheelTurnsToTheAppsValueWithoutReportingIt() = runComposeUiTest {
        val picked = Picked("s")
        showWheel(picked)
        val small = middleRow()
        picked.value = "x"
        waitForIdle()
        assertNotEquals(small, middleRow())
        onNode(hasStateDescription("Extra large")).assertExists()
        assertTrue(picked.reported.isEmpty())
        picked.value = "s"
        waitForIdle()
        assertEquals(small, middleRow())
        assertTrue(picked.reported.isEmpty())
    }

    @Test
    fun theArrowKeysAndAssistiveTechnologyStepPastADisabledOption() = runComposeUiTest {
        val picked = Picked("s")
        showWheel(picked)
        val wheel = onNode(hasStateDescription("Small"))
        wheel.performSemanticsAction(SemanticsActions.SetProgress) { it(1f) }
        waitForIdle()
        assertEquals("l", picked.value)
        val focusable = onNode(hasStateDescription("Large"))
        focusable.performSemanticsAction(SemanticsActions.RequestFocus)
        focusable.performKeyInput { pressKey(Key.DirectionUp) }
        waitForIdle()
        assertEquals("s", picked.value)
    }

    @Test
    fun aWizardSaysWhichStepItIsAtAndWhichCanBeLeftEmpty() = runComposeUiTest {
        show {
            FormWizard("Setup", listOf(FormWizardStep("a", "Name"), FormWizardStep("b", "Photo", "A face", optional = true)), 0) {}
        }
        onNodeWithText("Step 1 of 2").assertExists()
        onNodeWithText("A face · Optional", useUnmergedTree = true).assertExists()
    }

    @Test
    fun aSpeedDialOpensFromItsButtonAndClosesWithEscapeBackToIt() = runComposeUiTest {
        var open by mutableStateOf(false)
        show(Input.Pointer) {
            Fab(IconName.Plus, "Create", actions = listOf(FabAction("n", "Note")), open = open, onOpenChange = { open = it })
        }
        val fab = onNodeWithContentDescription("Create")
        fab.performSemanticsAction(SemanticsActions.Expand)
        waitForIdle()
        assertTrue(open)
        onNodeWithText("Note").performSemanticsAction(SemanticsActions.RequestFocus)
        onNodeWithText("Note").performKeyInput { pressKey(Key.Escape) }
        waitForIdle()
        assertEquals(false, open)
        fab.assertIsFocused().assertIsEnabled()
    }
}
