package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.layout.Column
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.rightClick
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.test.withKeyDown
import kotlin.test.Test
import kotlin.test.assertEquals

@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class ContextMenuTest {
    private fun longClickNamed(label: String) = SemanticsMatcher("long click named '$label'") {
        it.config.getOrNull(SemanticsActions.OnLongClick)?.label == label
    }

    private fun ComposeUiTest.show(input: Input = Input.Pointer, onClick: () -> Unit = {}) {
        setContent {
            AcmeTheme(Mode.Light, input) {
                Column {
                    Button("Before", onClick = {})
                    Menu(
                        label = "File actions",
                        triggerMode = MenuTriggerMode.Context,
                        items = listOf(
                            MenuItem.Action("Rename", {}, shortcut = "F2"),
                            MenuItem.Action("Delete", {}),
                        ),
                    ) { Button("Report", onClick = onClick) }
                }
            }
        }
    }

    private fun ComposeUiTest.assertClosed() {
        waitForIdle()
        onAllNodesWithText("Rename").assertCountEquals(0)
    }

    @Test
    fun theRegionAddsNoTabStopAndNoPressOfItsOwn() = runComposeUiTest {
        show()
        // The two buttons, and nothing around the second one.
        onAllNodes(hasClickAction()).assertCountEquals(2)

        onNodeWithText("Before").performSemanticsAction(SemanticsActions.RequestFocus)
        onNodeWithText("Before").assertIsFocused().performKeyInput { pressKey(Key.Tab) }
        onNodeWithText("Report").assertIsFocused()
    }

    @Test
    fun aScreenReaderOpensTheMenuWithTheNamedLongPressOfTheTrigger() = runComposeUiTest {
        show()
        onNodeWithText("Report")
            .assert(longClickNamed("File actions"))
            .performSemanticsAction(SemanticsActions.OnLongClick)
        onNodeWithText("Rename").assertIsDisplayed()
    }

    @Test
    fun theSecondaryButtonOpensTheMenuAndThePrimaryOneNeverDoes() = runComposeUiTest {
        var clicks = 0
        show { clicks++ }

        onNodeWithText("Report").performMouseInput { rightClick() }
        onNodeWithText("Rename").assertIsDisplayed()
        // A pointer's menu shows the shortcuts.
        onNodeWithText("F2").assertIsDisplayed()
        assertEquals(0, clicks)
        onNodeWithText("Rename").performKeyInput { pressKey(Key.Escape) }
        assertClosed()

        // Holding the primary button is a slow click, not a request for the menu.
        onNodeWithText("Report").performMouseInput { longClick() }
        assertClosed()
        assertEquals(1, clicks)

        onNodeWithText("Report").performMouseInput { click() }
        assertClosed()
        assertEquals(2, clicks)
    }

    @Test
    fun aLongTouchOpensTheMenuWithoutPressingTheTrigger() = runComposeUiTest {
        var clicks = 0
        show { clicks++ }

        onNodeWithText("Report").performTouchInput { click() }
        assertClosed()
        assertEquals(1, clicks)

        onNodeWithText("Report").performTouchInput { longClick() }
        onNodeWithText("Rename").assertIsDisplayed()
        assertEquals(1, clicks)
    }

    @Test
    fun theKeyboardOpensTheMenuFromTheFocusedTriggerAndGetsTheFocusBack() = runComposeUiTest {
        var clicks = 0
        show { clicks++ }
        onNodeWithText("Report").performSemanticsAction(SemanticsActions.RequestFocus)

        // Enter presses the trigger, and F10 alone is not the request.
        onNodeWithText("Report").performKeyInput { pressKey(Key.Enter) }
        assertEquals(1, clicks)
        onNodeWithText("Report").performKeyInput { pressKey(Key.F10) }
        assertClosed()

        onNodeWithText("Report").performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.F10) } }
        waitForIdle()
        onNodeWithText("Rename").assertIsDisplayed().assertIsFocused()
        onNodeWithText("Rename").performKeyInput { pressKey(Key.Escape) }
        assertClosed()
        onNodeWithText("Report").assertIsFocused()

        onNodeWithText("Report").performKeyInput { pressKey(Key(java.awt.event.KeyEvent.VK_CONTEXT_MENU)) }
        waitForIdle()
        onNodeWithText("Rename").assertIsDisplayed().assertIsFocused()
        onNodeWithText("Rename").performKeyInput { pressKey(Key.Escape) }
        assertClosed()
        onNodeWithText("Report").assertIsFocused()

        // Shift+F10 with another modifier belongs to someone else.
        onNodeWithText("Report").performKeyInput {
            withKeyDown(Key.CtrlLeft) { withKeyDown(Key.ShiftLeft) { pressKey(Key.F10) } }
        }
        assertClosed()
        assertEquals(1, clicks)
    }

    @Test
    fun theKeyboardDoesNotOpenTheMenuFromOutsideTheRegion() = runComposeUiTest {
        show()
        onNodeWithText("Before").performSemanticsAction(SemanticsActions.RequestFocus)
        onNodeWithText("Before").performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.F10) } }
        assertClosed()
    }
}
