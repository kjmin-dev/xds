package acme.ui

import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** The lists of [Select], [Menu] and [Combobox] that are long enough to scroll. */
@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class LongMenuTest {
    private val pane = SemanticsMatcher.keyIsDefined(SemanticsProperties.PaneTitle)

    private fun ComposeUiTest.showSelect(
        value: Int? = null,
        input: Input = Input.Pointer,
        onValueChange: (Int) -> Unit = {},
    ) {
        setContent {
            AcmeTheme(Mode.Light, input) {
                Select(
                    label = "Row",
                    options = described(200),
                    value = value,
                    onValueChange = onValueChange,
                    placeholder = "Choose",
                )
            }
        }
        // The field's own text is cleared from the tree in favor of its name.
        onNodeWithContentDescription("Row", substring = true).performClick()
        waitForIdle()
    }

    /** Rows of two heights, so that what scrolls cannot count on one. */
    private fun described(count: Int): List<SelectOption<Int>> =
        List(count) { SelectOption(it, "Option $it", if (it % 4 == 0) "More about it" else null) }

    /** 200 items: "Item 0", a separator, "Item 2" disabled, and the rest. */
    private fun items(onSelect: (Int) -> Unit = {}): List<MenuItem> = List(200) {
        if (it == 1) MenuItem.Separator else MenuItem.Action("Item $it", { onSelect(it) }, enabled = it != 2)
    }

    private fun ComposeUiTest.showMenu(items: List<MenuItem>, input: Input = Input.Pointer) {
        setContent {
            AcmeTheme(Mode.Light, input) {
                Menu("Rows", items) { open -> Button("Open", onClick = open) }
            }
        }
        onNodeWithText("Open").performClick()
        waitForIdle()
    }

    private fun ComposeUiTest.press(key: Key, times: Int = 1) {
        // The popup's root, where the keys go while it has the focus.
        onAllNodes(isRoot()).onLast().performKeyInput { repeat(times) { pressKey(key) } }
        waitForIdle()
    }

    private fun ComposeUiTest.assertOn(row: String) {
        onNodeWithText(row).assertIsDisplayed().assertIsFocused()
    }

    @Test
    fun theKeysMoveOverEveryOptionOfALongSelect() = runComposeUiTest {
        var chosen: Int? = null
        showSelect { chosen = it }
        assertOn("Option 0")
        press(Key.DirectionDown)
        assertOn("Option 1")
        press(Key.MoveEnd)
        assertOn("Option 199")
        press(Key.DirectionUp)
        assertOn("Option 198")
        press(Key.MoveHome)
        assertOn("Option 0")
        // Around the ends, as in a short list.
        press(Key.DirectionUp)
        assertOn("Option 199")
        press(Key.DirectionDown)
        assertOn("Option 0")
        press(Key.Tab)
        assertOn("Option 0")
        press(Key.MoveEnd)
        press(Key.Enter)
        assertEquals(199, chosen)
        onAllNodes(pane).assertCountEquals(0)
    }

    @Test
    fun aLongSelectOpensOnTheChosenOption() = runComposeUiTest {
        showSelect(value = 150)
        assertOn("Option 150")
        // Under a few others, which show that there are more.
        onNodeWithText("Option 148").assertIsDisplayed()
        press(Key.DirectionDown)
        assertOn("Option 151")
    }

    @Test
    fun keysPressedFasterThanTheListScrollsEachMoveByARow() = runComposeUiTest {
        showSelect()
        // No time passes between them, so none waits for the row of the one before.
        onAllNodes(isRoot()).onLast().performKeyInput {
            repeat(120) {
                keyDown(Key.DirectionDown)
                keyUp(Key.DirectionDown)
            }
        }
        waitForIdle()
        assertOn("Option 120")
        // At the rate a held key repeats, over rows that come into view one after another.
        press(Key.DirectionUp, times = 100)
        assertOn("Option 20")
    }

    @Test
    fun theKeysGoOnFromTheFocusedRowAfterTheWheelScrolledItAway() = runComposeUiTest {
        showSelect()
        press(Key.DirectionDown)
        onNode(pane).performMouseInput { scroll(100f) }
        waitForIdle()
        onAllNodesWithText("Option 2").assertCountEquals(0)
        press(Key.DirectionDown)
        assertOn("Option 2")
    }

    @Test
    fun togglingAnOptionOfALongSelectOfSeveralKeepsTheFocusOnIt() = runComposeUiTest {
        var values by mutableStateOf(setOf(3))
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Select(
                    label = "Rows",
                    options = List(200) { SelectOption(it, "Option $it") },
                    values = values,
                    onValuesChange = { values = it },
                )
            }
        }
        onNodeWithContentDescription("Rows", substring = true).performClick()
        waitForIdle()
        assertOn("Option 3")
        press(Key.MoveEnd)
        press(Key.Enter)
        assertEquals(setOf(3, 199), values)
        assertOn("Option 199")
    }

    private fun ComposeUiTest.showCombobox(
        options: List<SelectOption<Int>>,
        input: Input = Input.Pointer,
        onValueChange: (Int) -> Unit = {},
    ) {
        setContent {
            AcmeTheme(Mode.Light, input) { Combobox("Row", options, value = null, onValueChange) }
        }
        if (input == Input.Touch) onNodeWithContentDescription("Row", substring = true).performClick()
        waitForIdle()
        if (input == Input.Pointer) onNode(hasSetTextAction()).performClick()
        waitForIdle()
    }

    /** The highlight is on [row], which the field says, and all of the row is in the list's view. */
    private fun ComposeUiTest.assertMarked(row: String) {
        onNode(hasSetTextAction()).assert(hasStateDescription(row)).assertIsFocused()
        assertWhole(row)
    }

    private fun ComposeUiTest.assertWhole(text: String) {
        val list = onNode(pane).fetchSemanticsNode().boundsInRoot
        val node = onNodeWithText(text).fetchSemanticsNode()
        // Its own box, which what clips it does not make smaller.
        val (top, bottom) = node.positionInRoot.y to node.positionInRoot.y + node.size.height
        assertTrue(top >= list.top && bottom <= list.bottom, "$text at $top..$bottom of ${list.top}..${list.bottom}")
    }

    private fun ComposeUiTest.pressInField(key: Key, times: Int = 1) {
        onNode(hasSetTextAction()).performKeyInput { repeat(times) { pressKey(key) } }
        waitForIdle()
    }

    // behavior: Combobox.showsHighlight
    @Test
    fun aComboboxScrollsWithItsHighlight() = runComposeUiTest {
        var chosen: Int? = null
        showCombobox(described(200)) { chosen = it }
        for (at in 0..<40) {
            pressInField(Key.DirectionDown)
            assertMarked("Option $at")
        }
        for (at in 38 downTo 20) {
            pressInField(Key.DirectionUp)
            assertMarked("Option $at")
        }
        // Around the start, as in a Select, and back.
        pressInField(Key.DirectionUp, times = 21)
        assertMarked("Option 199")
        pressInField(Key.DirectionDown)
        assertMarked("Option 0")
        // Keys pressed faster than it scrolls.
        onNode(hasSetTextAction()).performKeyInput {
            repeat(120) {
                keyDown(Key.DirectionDown)
                keyUp(Key.DirectionDown)
            }
        }
        waitForIdle()
        assertMarked("Option 120")
        onNode(hasSetTextAction()).performKeyInput {
            for (key in listOf(Key.DirectionDown, Key.DirectionDown, Key.Enter)) {
                keyDown(key)
                keyUp(key)
            }
        }
        waitForIdle()
        assertEquals(122, chosen)
        onNode(hasSetTextAction()).performClick()
        // What is typed finds others, and the first of them is highlighted.
        onNode(hasSetTextAction()).performTextReplacement("ption 1")
        waitForIdle()
        assertMarked("Option 1")
    }

    // behavior: Combobox.showsHighlight
    @Test
    fun theFirstOptionOfAGroupBringsItsNameIntoView() = runComposeUiTest {
        showCombobox(List(40) { SelectOption(it, "Option $it", group = "Group ${it / 10}") })
        pressInField(Key.DirectionDown, times = 25)
        assertMarked("Option 24")
        pressInField(Key.DirectionUp, times = 4)
        assertMarked("Option 20")
        assertWhole("Group 2")
        pressInField(Key.DirectionUp, times = 20)
        assertMarked("Option 0")
        assertWhole("Group 0")
    }

    @Test
    fun aLongComboboxComposesTheRowsInViewAndCountsThemAll() {
        for (input in Input.entries) {
            runComposeUiTest {
                showCombobox(List(2000) { SelectOption(it, "Option $it") }, input)
                val rows = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.CollectionItemInfo))
                assertTrue(rows.fetchSemanticsNodes().size in 5..30, "$input")
                val list = onNode(SemanticsMatcher.keyIsDefined(SemanticsProperties.CollectionInfo)).fetchSemanticsNode()
                assertEquals(2000, list.config[SemanticsProperties.CollectionInfo].rowCount, "$input")
            }
        }
    }

    @Test
    fun theKeysSkipTheSeparatorAndTheDisabledItemOfALongMenu() = runComposeUiTest {
        var chosen: Int? = null
        showMenu(items { chosen = it })
        assertOn("Item 0")
        press(Key.DirectionDown)
        assertOn("Item 3")
        press(Key.DirectionUp)
        assertOn("Item 0")
        press(Key.MoveEnd)
        assertOn("Item 199")
        press(Key.MoveHome)
        assertOn("Item 0")
        press(Key.DirectionDown, times = 60)
        assertOn("Item 62")
        press(Key.Enter)
        assertEquals(62, chosen)
        onAllNodes(pane).assertCountEquals(0)
        onNodeWithText("Open").assertIsFocused()
    }

    @Test
    fun aLongMenuComposesTheRowsInViewAndCountsThemAll() = runComposeUiTest {
        showMenu(items())
        onAllNodesWithText("Item 199").assertCountEquals(0)
        // The actions alone: a separator is no row.
        val list = onNode(pane).fetchSemanticsNode().config.getOrNull(SemanticsProperties.CollectionInfo)
        assertEquals(199, list?.rowCount)
        press(Key.MoveEnd)
        val row = onNodeWithText("Item 199").fetchSemanticsNode().config.getOrNull(SemanticsProperties.CollectionItemInfo)
        assertEquals(198, row?.rowIndex)
    }

    @Test
    fun aLongMenuOpensOnItsSelectedItem() = runComposeUiTest {
        showMenu(List(200) { MenuItem.Action("Item $it", {}, selected = it == 150) })
        assertOn("Item 150")
    }

    @Test
    fun escapeClosesALongListWithoutChoosing() = runComposeUiTest {
        var chosen: Int? = null
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    Menu("Rows", items { chosen = it }) { open -> Button("Open", onClick = open) }
                    Select(
                        label = "Row",
                        options = List(200) { SelectOption(it, "Option $it") },
                        value = null,
                        onValueChange = { chosen = it },
                    )
                }
            }
        }
        onNodeWithText("Open").performClick()
        waitForIdle()
        press(Key.MoveEnd)
        press(Key.Escape)
        onAllNodes(pane).assertCountEquals(0)
        onNodeWithText("Open").assertIsFocused()

        onNodeWithContentDescription("Row", substring = true).performClick()
        waitForIdle()
        press(Key.MoveEnd)
        press(Key.Escape)
        onAllNodes(pane).assertCountEquals(0)
        assertEquals(null, chosen)
    }

    @Test
    fun aLongMenuIsAsWideAsAShortOneOfTheSameLongestRow() {
        val longest = listOf(
            MenuItem.Action("Pin", {}),
            MenuItem.Action("Duplicate the selected rows", {}),
            MenuItem.Action("Move to another collection", {}, IconName.Search, shortcut = "Ctrl+Shift+M", selected = true),
            MenuItem.Action("Delete everything in this collection", {}, IconName.Search, danger = true),
        )
        for (item in longest) {
            val (short, long) = listOf(40, 60).map { count ->
                var width = 0
                runComposeUiTest {
                    showMenu(List(count) { if (it == count - 1) item else MenuItem.Action("Row", {}) })
                    width = onNode(pane).fetchSemanticsNode().size.width
                }
                width
            }
            assertEquals(short, long, item.label)
        }
    }

    @Test
    fun onTouchALongSelectOpensOnTheChosenOption() = runComposeUiTest {
        showSelect(value = 150, input = Input.Touch)
        onNodeWithText("Option 150").assertIsDisplayed()
        onNodeWithText("Option 148").assertIsDisplayed()
    }

    @Test
    fun onTouchALongMenuOpensOnTheSelectedItem() = runComposeUiTest {
        showMenu(List(200) { MenuItem.Action("Item $it", {}, selected = it == 199) }, Input.Touch)
        onNodeWithText("Item 199").assertIsDisplayed()
        onAllNodesWithText("Item 0").assertCountEquals(0)
    }

    @Test
    fun aLongSelectDrawnOpenShowsTheChosenOption() = runComposeUiTest {
        // The popup is as wide as the field, which has no width before its first layout: descriptions
        // wrapped into none would push the chosen option out of view.
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Select(
                    label = "Row",
                    options = described(200),
                    value = 150,
                    onValueChange = {},
                    modifier = Modifier,
                    placeholder = null,
                    description = null,
                    error = null,
                    enabled = true,
                    initiallyOpen = true,
                )
            }
        }
        waitForIdle()
        assertOn("Option 150")
        onNodeWithText("Option 148").assertIsDisplayed()
    }

    @Test
    fun aLongMenuDrawnOpenShowsRowsAboveTheSelectedItem() {
        // Drawn as the preview's images are: in such a scene the focus is asked for before the
        // popup's first layout, when no row is in view yet.
        val scene = ImageComposeScene(400, 400) {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Menu(
                    label = "Rows",
                    items = List(200) { MenuItem.Action("Item $it", {}, selected = it == 150) },
                    modifier = Modifier,
                    align = MenuAlign.Start,
                    initiallyOpen = true,
                ) { open -> Button("Open", onClick = open) }
            }
        }
        try {
            for (frame in 0..6) scene.render(nanoTime = frame * 80_000_000L).close()
            fun texts(node: SemanticsNode): List<String> =
                node.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text }
                    .takeIf { node.boundsInRoot.height > 0f }.orEmpty() + node.children.flatMap(::texts)
            val rows = scene.semanticsOwners.flatMap { texts(it.rootSemanticsNode) }.filter { it.startsWith("Item") }
            assertTrue(rows.containsAll(listOf("Item 148", "Item 149", "Item 150")), "In view: $rows")
        } finally {
            scene.close()
        }
    }

    @Test
    fun onTouchAShortListThatScrollsOpensOnTheSelectedRow() = runComposeUiTest {
        showMenu(List(40) { MenuItem.Action("Item $it", {}, selected = it == 35) }, Input.Touch)
        onNodeWithText("Item 35").assertIsDisplayed()
        onNodeWithText("Item 33").assertIsDisplayed()
    }

    @Test
    fun onTouchAListThatFitsShowsEveryRow() = runComposeUiTest {
        showMenu(List(5) { MenuItem.Action("Item $it", {}, selected = it == 4) }, Input.Touch)
        repeat(5) { onNodeWithText("Item $it").assertIsDisplayed() }
    }

    @Test
    fun aLongListIsNotScrolledForAnOptionNearItsStart() = runComposeUiTest {
        showSelect(value = 2, input = Input.Touch)
        onNodeWithText("Option 0").assertIsDisplayed()
        onNodeWithText("Option 2").assertIsDisplayed()
    }
}
