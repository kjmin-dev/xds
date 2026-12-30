package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull

/** What a field can be told beside its value: that it is only to be read, and to say when a change is over. */
@OptIn(ExperimentalTestApi::class)
class InputOptionsTest {
    private fun ComposeUiTest.show(content: @Composable () -> Unit) =
        setContent { AcmeTheme(Mode.Light, Input.Pointer) { Column { content() } } }

    // behavior: TextField.keepsReadOnlyText
    // behavior: SearchField.keepsReadOnlyText
    @Test
    fun aReadOnlyFieldTakesTheFocusAndASelectionAndKeepsItsText() = runComposeUiTest {
        val changes = mutableListOf<String>()
        show {
            TextField("Id", "ws-7", { changes += it }, readOnly = true)
            TextField("Notes", "Long", { changes += it }, multiline = true, readOnly = true)
            SearchField("Query", "Ada", { changes += it }, readOnly = true)
        }
        // Nothing to empty it with, by a press or by Escape.
        onNodeWithContentDescription("Clear").assertDoesNotExist()
        for (name in listOf("Id", "Notes", "Query")) {
            val field = onNodeWithContentDescription(name)
            field.performClick()
            field.assertIsFocused()
            val config = field.fetchSemanticsNode().config
            assertEquals(false, config[SemanticsProperties.IsEditable], name)
            assertNull(config.getOrNull(SemanticsActions.SetText), name)
            assertNull(config.getOrNull(SemanticsActions.PasteText), name)
            field.performSemanticsAction(SemanticsActions.SetSelection) { it(0, 2, false) }
            waitForIdle()
            assertEquals(TextRange(0, 2), field.fetchSemanticsNode().config[SemanticsProperties.TextSelectionRange], name)
            field.performKeyInput {
                pressKey(Key.Backspace)
                pressKey(Key.X)
                pressKey(Key.Escape)
            }
        }
        waitForIdle()
        assertEquals(emptyList(), changes)
    }

    // behavior: Slider.reportsEnd
    @Test
    fun aSliderTellsOfTheEndOfAChangeOnceAfterItsLastValue() = runComposeUiTest {
        val heard = mutableListOf<String>()
        // The app gives back what it is told only later, so the slider has the old value till then.
        show {
            Slider(
                "Volume", 50f, { heard += "to $it" }, Modifier.width(300.dp),
                onValueChangeFinished = { heard += "end $it" },
            )
        }
        val slider = onNodeWithContentDescription("Volume")
        slider.performTouchInput {
            down(center)
            moveBy(Offset(60f, 0f))
            moveBy(Offset(30f, 0f))
        }
        waitForIdle()
        assertFalse(heard.isEmpty())
        assertFalse(heard.any { it.startsWith("end") }, "$heard")
        val last = heard.last()
        val count = heard.size
        slider.performTouchInput { up() }
        waitForIdle()
        assertEquals(last.replace("to", "end"), heard.last())
        assertEquals(count + 1, heard.size)

        heard.clear()
        // A press of a mouse moves the thumb at once, and ends as the button comes up.
        slider.performMouseInput {
            moveTo(Offset(center.x * 1.5f, center.y))
            press()
        }
        waitForIdle()
        assertEquals(1, heard.size)
        slider.performMouseInput { release() }
        waitForIdle()
        assertEquals(listOf(heard.first(), heard.first().replace("to", "end")), heard)

        heard.clear()
        // Where the thumb is, neither a press nor a key that cannot move it changes anything.
        slider.performMouseInput {
            moveTo(center)
            press()
            release()
        }
        slider.performKeyInput { pressKey(Key.Tab) }
        waitForIdle()
        assertEquals(emptyList(), heard)
    }

    @Test
    fun aSliderTellsOfTheEndAfterEachKeyAndStepAndAsItIsDisabledInTheMiddle() = runComposeUiTest {
        val heard = mutableListOf<String>()
        var volume by mutableStateOf(99f)
        var price by mutableStateOf(20f..80f)
        var enabled by mutableStateOf(true)
        show {
            Slider(
                "Volume", volume, { volume = it; heard += "to $it" }, Modifier.width(300.dp), enabled = enabled,
                onValueChangeFinished = { heard += "end $it" },
            )
            Slider(
                "Price", price, { price = it; heard += "to $it" }, step = 10f,
                onValuesChangeFinished = { heard += "end $it" },
            )
        }
        val slider = onNodeWithContentDescription("Volume")
        slider.performSemanticsAction(SemanticsActions.RequestFocus)
        repeat(2) { slider.performKeyInput { pressKey(Key.DirectionRight) } }
        waitForIdle()
        // The second had nowhere to go.
        assertEquals(listOf("to 100.0", "end 100.0"), heard)
        heard.clear()
        slider.performSemanticsAction(SemanticsActions.SetProgress) { it(40f) }
        assertEquals(listOf("to 40.0", "end 40.0"), heard)
        heard.clear()
        val start = onNodeWithContentDescription("Price, Start")
        start.performSemanticsAction(SemanticsActions.RequestFocus)
        start.performKeyInput { pressKey(Key.DirectionUp) }
        waitForIdle()
        onNodeWithContentDescription("Price, End").performSemanticsAction(SemanticsActions.SetProgress) { it(60f) }
        waitForIdle()
        assertEquals(listOf("to 30.0..80.0", "end 30.0..80.0", "to 30.0..60.0", "end 30.0..60.0"), heard)
        heard.clear()
        slider.performTouchInput {
            down(center)
            moveBy(Offset(60f, 0f))
        }
        waitForIdle()
        enabled = false
        waitForIdle()
        assertEquals("end $volume", heard.last())
        slider.performTouchInput { up() }
        waitForIdle()
        assertEquals(1, heard.count { it.startsWith("end") })
    }
}
