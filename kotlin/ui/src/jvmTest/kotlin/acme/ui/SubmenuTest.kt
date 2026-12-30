package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.LayoutDirection
import androidx.navigationevent.DirectNavigationEventInput
import androidx.navigationevent.compose.LocalNavigationEventDispatcherOwner
import kotlin.math.abs
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** The items of an item of a [Menu], beside its row with a pointer and in the same sheet on touch. */
@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class SubmenuTest {
    private val pane = SemanticsMatcher.keyIsDefined(SemanticsProperties.PaneTitle)
    private val collapsed = SemanticsMatcher.keyIsDefined(SemanticsActions.Expand)
    private val expanded = SemanticsMatcher.keyIsDefined(SemanticsActions.Collapse)
    private val chosen = mutableListOf<String>()

    /** The Back of the platform, which Escape is in a window of the desktop. */
    private var back = DirectNavigationEventInput()

    private fun act(label: String, enabled: Boolean = true) =
        MenuItem.Action(label, { chosen += label }, enabled = enabled)

    private fun ComposeUiTest.show(
        input: Input = Input.Pointer,
        direction: LayoutDirection = LayoutDirection.Ltr,
        at: Alignment = Alignment.TopStart,
    ) {
        back = DirectNavigationEventInput()
        setContent {
            val dispatcher = checkNotNull(LocalNavigationEventDispatcherOwner.current).navigationEventDispatcher
            LaunchedEffect(dispatcher) { dispatcher.addInput(back) }
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                AcmeTheme(Mode.Light, input) {
                    Box(Modifier.fillMaxSize(), contentAlignment = at) {
                        Menu(
                            "Report",
                            listOf(
                                act("Rename"),
                                MenuItem.Separator,
                                MenuItem.Submenu(
                                    "Share",
                                    listOf(
                                        act("Locked", enabled = false),
                                        act("Copy the link"),
                                        MenuItem.Submenu("Send to", listOf(act("The team"), act("Everyone"))),
                                    ),
                                ),
                                MenuItem.Submenu("Export", listOf(act("PDF")), enabled = false),
                                act("Delete"),
                            ),
                        ) { open -> Button("Actions", onClick = open) }
                    }
                }
            }
        }
        onNodeWithText("Actions").performSemanticsAction(SemanticsActions.RequestFocus)
    }

    private fun ComposeUiTest.press(key: Key) = press(listOf(key))

    private fun ComposeUiTest.press(keys: List<Key>) {
        for (key in keys) {
            // The popup's root, where the keys go while it has the focus.
            onAllNodes(isRoot()).onLast().performKeyInput { pressKey(key) }
            waitForIdle()
        }
    }

    private fun ComposeUiTest.assertOn(row: String) {
        onNodeWithText(row).assertIsDisplayed().assertIsFocused()
    }

    private fun ComposeUiTest.assertGone(row: String) {
        onAllNodesWithText(row).assertCountEquals(0)
    }

    private fun ComposeUiTest.boundsOf(row: String): Rect = onNodeWithText(row).fetchSemanticsNode().boundsInWindow

    /** Moves the mouse, from where it is, to the middle of a row, or to a place in it. */
    private fun ComposeUiTest.hover(row: String, at: (Rect) -> Offset = { it.center }) {
        val bounds = boundsOf(row)
        val popup = onAllNodes(isRoot()).onLast()
        val corner = popup.fetchSemanticsNode().positionInWindow
        popup.performMouseInput { moveTo(at(bounds) - corner) }
    }

    // behavior: Menu.opensSubmenus
    @Test
    fun theKeysOpenTheMenuOfARowOnItsFirstItem() = runComposeUiTest {
        show()
        press(Key.Enter)
        assertOn("Rename")
        press(Key.DirectionDown)
        assertOn("Share")
        for (key in listOf(Key.DirectionRight, Key.Enter, Key.Spacebar)) {
            onNodeWithText("Share").assert(collapsed)
            press(key)
            // The first is disabled.
            assertOn("Copy the link")
            onNodeWithText("Share").assert(expanded)
            press(Key.DirectionLeft)
            assertGone("Copy the link")
            assertOn("Share")
        }
        onNodeWithText("Export").assertIsNotEnabled()
        press(Key.DirectionDown)
        assertOn("Delete")
        // It has nothing to open.
        press(Key.DirectionRight)
        assertOn("Delete")
        assertEquals(emptyList(), chosen)
    }

    // behavior: Menu.leavesSubmenus
    @Test
    fun escapeAndTheKeyThatPointsBackCloseTheInnermostAlone() = runComposeUiTest {
        show()
        press(Key.Enter)
        for (key in listOf(Key.Escape, Key.DirectionLeft)) {
            press(listOf(Key.MoveHome, Key.DirectionDown, Key.DirectionRight, Key.DirectionDown, Key.DirectionRight))
            assertOn("The team")
            onAllNodes(pane).assertCountEquals(3)
            press(key)
            assertGone("The team")
            assertOn("Send to")
            press(key)
            assertGone("Copy the link")
            assertOn("Share")
        }
        press(Key.DirectionLeft)
        assertOn("Share")
        press(Key.Escape)
        onAllNodes(pane).assertCountEquals(0)
        onNodeWithText("Actions").assertIsFocused()
    }

    // behavior: Menu.choosesInSubmenu
    @Test
    fun aChoiceInASubmenuRunsAndClosesEveryMenu() = runComposeUiTest {
        show()
        press(listOf(Key.Enter, Key.DirectionDown, Key.Enter, Key.DirectionDown, Key.Enter, Key.DirectionDown))
        assertOn("Everyone")
        press(Key.Enter)
        assertEquals(listOf("Everyone"), chosen)
        onAllNodes(pane).assertCountEquals(0)
        onNodeWithText("Actions").assertIsFocused()

        onNodeWithText("Actions").performClick()
        onNodeWithText("Share").performClick()
        onNodeWithText("Copy the link").performClick()
        waitForIdle()
        assertEquals(listOf("Everyone", "Copy the link"), chosen)
        onAllNodes(pane).assertCountEquals(0)
    }

    @Test
    fun thePointerOpensTheMenuOfTheRowItRestsOnAndClosesItOnAnother() = runComposeUiTest {
        show()
        onNodeWithText("Actions").performClick()
        waitForIdle()
        mainClock.autoAdvance = false
        hover("Share")
        mainClock.advanceTimeBy(100)
        assertGone("Copy the link")
        mainClock.advanceTimeBy(300)
        onNodeWithText("Copy the link").assertIsDisplayed()
        hover("Send to")
        mainClock.advanceTimeBy(400)
        onNodeWithText("Everyone").assertIsDisplayed()
        // The keys go into the menu it opened.
        press(Key.DirectionRight)
        mainClock.advanceTimeBy(100)
        assertOn("The team")
        hover("Everyone")
        mainClock.advanceTimeBy(500)
        onAllNodes(pane).assertCountEquals(3)
        hover("Rename")
        mainClock.advanceTimeBy(500)
        onAllNodes(pane).assertCountEquals(1)
        // A press opens it at once, and another leaves it open.
        hover("Share")
        repeat(2) {
            onNodeWithText("Share").performMouseInput { click() }
            mainClock.advanceTimeBy(50)
            onNodeWithText("Copy the link").assertIsDisplayed()
        }
        assertEquals(emptyList(), chosen)
    }

    @Test
    fun thePointerCrossesTheRowsOnItsWayToTheSubmenu() = runComposeUiTest {
        show()
        onNodeWithText("Actions").performClick()
        waitForIdle()
        mainClock.autoAdvance = false
        hover("Share")
        mainClock.advanceTimeBy(300)
        hover("Share") { Offset(it.right - 40, it.bottom - 2) }
        mainClock.advanceTimeBy(50)
        // Slowly over the row under it, toward the lower rows of its menu.
        for (step in 1..3) {
            hover("Export") { Offset(it.right - 40 + step * 4, it.top + step) }
            mainClock.advanceTimeBy(200)
            onNodeWithText("Send to").assertIsDisplayed()
        }
        hover("Send to") { Offset(it.left + 4, it.center.y) }
        mainClock.advanceTimeBy(600)
        onAllNodes(pane).assertCountEquals(3)
        // Straight down is no way to it.
        hover("Share") { Offset(it.left + 20, it.bottom - 2) }
        mainClock.advanceTimeBy(50)
        hover("Delete") { Offset(it.left + 20, it.top + 2) }
        mainClock.advanceTimeBy(20)
        hover("Delete") { Offset(it.left + 18, it.top + 4) }
        mainClock.advanceTimeBy(50)
        onAllNodes(pane).assertCountEquals(1)
    }

    @Test
    fun aPressOutsideClosesEveryMenuAlsoBetweenThem() = runComposeUiTest {
        show()
        for (corner in listOf(true, false)) {
            onNodeWithText("Actions").performClick()
            onNodeWithText("Share").performClick()
            waitForIdle()
            val menu = onAllNodes(pane)[0].fetchSemanticsNode().boundsInWindow
            val submenu = onAllNodes(pane)[1].fetchSemanticsNode().boundsInWindow
            // Over the submenu, beside the menu; or far from both.
            val at = if (corner) Offset(submenu.right - 4, menu.top + 4) else Offset(menu.left + 20, menu.bottom + 60)
            assertTrue(!menu.contains(at) && !submenu.contains(at))
            onAllNodes(isRoot())[0].performMouseInput { click(at) }
            waitForIdle()
            onAllNodes(pane).assertCountEquals(0)
        }
        assertEquals(emptyList(), chosen)
    }

    @Test
    fun aSubmenuIsAtTheHeightOfItsRowOnTheSideThatHasRoom() {
        fun place(direction: LayoutDirection, at: Alignment, keys: List<Key>, check: (row: Rect, item: Rect) -> Unit) =
            runComposeUiTest {
                show(direction = direction, at = at)
                press(listOf(Key.Enter, Key.DirectionDown) + keys)
                assertOn("Copy the link")
                val row = boundsOf("Share")
                assertTrue(abs(boundsOf("Locked").top - row.top) < 1f, "Its first item is at ${boundsOf("Locked")}, its row at $row")
                check(row, boundsOf("Copy the link"))
            }
        val right = { row: Rect, item: Rect -> assertTrue(item.left >= row.right, "$item is not right of $row") }
        val left = { row: Rect, item: Rect -> assertTrue(item.right <= row.left, "$item is not left of $row") }
        place(LayoutDirection.Ltr, Alignment.TopStart, listOf(Key.DirectionRight), right)
        place(LayoutDirection.Ltr, Alignment.TopEnd, listOf(Key.DirectionRight), left)
        // Mirrored: the key that points to where it opens is Left.
        place(LayoutDirection.Rtl, Alignment.TopStart, listOf(Key.DirectionRight, Key.DirectionLeft), left)
        place(LayoutDirection.Rtl, Alignment.TopEnd, listOf(Key.DirectionLeft), right)
    }

    @Test
    fun onTouchTheSheetShowsTheItemsOfARowInPlaceOfItsOwn() = runComposeUiTest {
        show(Input.Touch)
        onNodeWithText("Actions").performClick()
        waitForIdle()
        assertGone("Back")
        onNodeWithText("Export").assertIsNotEnabled()
        onNodeWithText("Share").assert(collapsed).performClick()
        waitForIdle()
        assertGone("Rename")
        onNodeWithText("Copy the link").assertIsDisplayed()
        // The title, which a screen reader goes on from.
        assertOn("Share")
        onNodeWithText("Send to").performClick()
        waitForIdle()
        assertOn("Send to")
        // The way back, by its row and by Back.
        onNodeWithText("Back").performClick()
        waitForIdle()
        onNodeWithText("Copy the link").assertIsDisplayed()
        assertOn("Send to")
        back.backCompleted()
        waitForIdle()
        onNodeWithText("Rename").assertIsDisplayed()
        assertOn("Share")
        assertGone("Back")
        back.backCompleted()
        waitForIdle()
        mainClock.advanceTimeBy(1000)
        assertGone("Rename")
        assertEquals(emptyList(), chosen)

        // It opens on its first items again.
        onNodeWithText("Actions").performClick()
        waitForIdle()
        onNodeWithText("Share").performClick()
        waitForIdle()
        onNodeWithText("Copy the link").performClick()
        waitForIdle()
        assertEquals(listOf("Copy the link"), chosen)
        assertGone("Copy the link")
        onNodeWithText("Actions").performClick()
        waitForIdle()
        onNodeWithText("Rename").assertIsDisplayed()
    }
}
