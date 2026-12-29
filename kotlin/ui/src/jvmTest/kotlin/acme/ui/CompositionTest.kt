package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.text.input.ImeAction
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** The keys an input method has while it composes, in the fields that act on them themselves. */
@OptIn(ExperimentalTestApi::class)
class CompositionTest {
    private val cities = listOf(
        SelectOption("busan", "부산"),
        SelectOption("seoul", "서울"),
        SelectOption("suwon", "수원"),
        SelectOption("ulsan", "울산"),
    )

    private fun ComposeUiTest.show(input: Input = Input.Pointer, content: @Composable () -> Unit): InputMethod {
        val keyboard = InputMethod()
        setContent { AcmeTheme(Mode.Light, input) { keyboard.Host(content) } }
        return keyboard
    }

    private fun ComposeUiTest.field() = onNode(hasSetTextAction())

    private fun ComposeUiTest.text() =
        field().fetchSemanticsNode().config.getOrNull(SemanticsProperties.EditableText)?.text

    private fun ComposeUiTest.press(key: Key) {
        field().performKeyInput { pressKey(key) }
        waitForIdle()
    }

    /** Whether the list shows the option. The field's own text is no node of its own. */
    private fun ComposeUiTest.lists(label: String) = onAllNodesWithText(label).fetchSemanticsNodes().any {
        it.config.getOrNull(SemanticsProperties.EditableText) == null
    }

    private fun ComposeUiTest.compose(keyboard: InputMethod, text: String) {
        runOnIdle { keyboard.compose(text) }
        waitForIdle()
    }

    private fun ComposeUiTest.finish(keyboard: InputMethod) {
        runOnIdle { keyboard.finish() }
        waitForIdle()
    }

    // behavior: Combobox.leavesKeysToInputMethod
    @Test
    fun aComboboxLeavesTheKeysOfACompositionAlone() = runComposeUiTest {
        var chosen by mutableStateOf<String?>(null)
        val keyboard = show { Combobox("City", cities, chosen, { chosen = it }) }
        field().performClick()
        compose(keyboard, "울")
        // The first match, and the one Down would go on to.
        val marked = field().fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)
        assertEquals("울산", marked)
        for (key in listOf(Key.Enter, Key.NumPadEnter, Key.Escape, Key.DirectionDown, Key.DirectionUp)) {
            press(key)
            assertEquals(null, chosen, "$key")
            assertEquals("울", text(), "$key")
            assertTrue(lists("서울") && lists("울산"), "$key")
            assertEquals(marked, field().fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription), "$key")
        }
        finish(keyboard)
        press(Key.DirectionDown)
        press(Key.Enter)
        assertEquals("seoul", chosen)
        assertEquals("서울", text())
        assertEquals(false, lists("울산"))
    }

    @Test
    fun aComboboxOfSeveralLeavesTheKeysOfACompositionAlone() = runComposeUiTest {
        var chosen by mutableStateOf(emptyList<String>())
        val keyboard = show { Combobox("Cities", cities, chosen, { chosen = it }) }
        field().performClick()
        compose(keyboard, "울")
        for (key in listOf(Key.Enter, Key.Escape, Key.DirectionDown)) {
            press(key)
            assertEquals(emptyList(), chosen, "$key")
            assertTrue(lists("서울"), "$key")
        }
        finish(keyboard)
        press(Key.Enter)
        assertEquals(listOf("ulsan"), chosen)
        press(Key.Escape)
        assertEquals(false, lists("서울"))
    }

    @Test
    fun theSheetOfAComboboxLeavesTheKeysOfACompositionAlone() = runComposeUiTest {
        var chosen by mutableStateOf<String?>(null)
        val keyboard = show(Input.Touch) { Combobox("City", cities, chosen, { chosen = it }) }
        onNodeWithContentDescription("City").performClick()
        waitForIdle()
        field().performClick()
        compose(keyboard, "울")
        for (key in listOf(Key.Enter, Key.Escape)) {
            press(key)
            assertEquals(null, chosen, "$key")
            assertEquals("울", text(), "$key")
        }
        finish(keyboard)
        press(Key.Enter)
        assertEquals("ulsan", chosen)
    }

    // behavior: SearchField.leavesKeysToInputMethod
    @Test
    fun aSearchFieldIsNeitherSentNorClearedByTheKeysOfAComposition() = runComposeUiTest {
        var query by mutableStateOf("")
        val sent = mutableListOf<String>()
        val keyboard = show { SearchField("Search", query, { query = it }, onSubmit = { sent += query }) }
        field().performClick()
        compose(keyboard, "날씨")
        press(Key.Enter)
        press(Key.Escape)
        assertEquals("날씨", query)
        assertTrue(sent.isEmpty())
        finish(keyboard)
        press(Key.Enter)
        assertEquals(listOf("날씨"), sent)
        press(Key.Escape)
        assertEquals("", query)
    }

    // behavior: TextField.leavesKeysToInputMethod
    @Test
    fun aTextFieldKeepsTheKeysOfACompositionFromWhatIsAroundIt() = runComposeUiTest {
        var name by mutableStateOf("")
        var sent = 0
        var passed = 0
        val keyboard = show {
            // Where a sheet or a Lightbox hears the Escape that no field took.
            Box(
                Modifier.onKeyEvent {
                    if (it.type == KeyEventType.KeyDown && it.key == Key.Escape) passed++
                    false
                },
            ) {
                TextField(
                    "Name",
                    name,
                    { name = it },
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                    onSubmit = { sent++ },
                )
            }
        }
        field().performClick()
        compose(keyboard, "한글")
        press(Key.Enter)
        assertEquals(0, sent)
        press(Key.Escape)
        assertEquals(0, passed)
        assertEquals("한글", name)
        finish(keyboard)
        press(Key.Enter)
        assertEquals(1, sent)
        press(Key.Escape)
        assertEquals(1, passed)
    }

    // An on-screen keyboard's own button is the person's: it sends what is being composed.
    @Test
    fun theActionOfAnOnScreenKeyboardIsNoKeyOfAComposition() = runComposeUiTest {
        var query by mutableStateOf("")
        val sent = mutableListOf<String>()
        val keyboard = show(Input.Touch) { SearchField("Search", query, { query = it }, onSubmit = { sent += query }) }
        field().performClick()
        compose(keyboard, "날씨")
        field().performImeAction()
        waitForIdle()
        assertEquals(listOf("날씨"), sent)
    }

    // behavior: NumberField.leavesKeysToInputMethod
    @Test
    fun aNumberFieldLeavesTheKeysOfACompositionAlone() = runComposeUiTest {
        var value by mutableStateOf<Double?>(1.0)
        val commits = mutableListOf<Double?>()
        val keyboard = show { NumberField("Amount", value, { value = it }, onCommit = { commits += it }) }
        field().performClick()
        compose(keyboard, "2")
        for (key in listOf(Key.Enter, Key.DirectionUp, Key.DirectionDown)) {
            press(key)
            assertEquals(12.0, value, "$key")
            assertTrue(commits.isEmpty(), "$key")
        }
        finish(keyboard)
        press(Key.Enter)
        assertEquals(listOf<Double?>(12.0), commits)
        press(Key.DirectionUp)
        assertEquals(13.0, value)
    }

    // A press on an option or on the clear control ends what was being composed, though the input
    // method says nothing of it: the keys after it are the field's.
    @Test
    fun aTextTheFieldPutsInPlaceOfACompositionHasItsKeysBack() {
        runComposeUiTest {
            var chosen by mutableStateOf<String?>(null)
            val keyboard = show { Combobox("City", cities, chosen, { chosen = it }) }
            field().performClick()
            compose(keyboard, "울")
            onNodeWithText("울산").performClick()
            waitForIdle()
            assertEquals("ulsan", chosen)
            press(Key.DirectionDown)
            press(Key.DirectionDown)
            press(Key.Enter)
            assertEquals("busan", chosen)
        }
        runComposeUiTest {
            var query by mutableStateOf("")
            var sent = 0
            val keyboard = show { SearchField("Search", query, { query = it }, onSubmit = { sent++ }) }
            field().performClick()
            compose(keyboard, "날씨")
            onNodeWithContentDescription("Clear").performClick()
            waitForIdle()
            assertEquals("", query)
            press(Key.Enter)
            assertEquals(1, sent)
        }
    }

    // A phone's keyboard composes a word for as long as it is typed.
    @Test
    fun anAreaOfTextStartsALineWithEnterInAComposition() = runComposeUiTest {
        var text by mutableStateOf("")
        val keyboard = show(Input.Touch) { TextField("Notes", text, { text = it }, multiline = true) }
        field().performClick()
        compose(keyboard, "word")
        press(Key.Enter)
        assertEquals("word\n", text)
    }

    // behavior: TagInput.leavesKeysToInputMethod
    @Test
    fun aTagInputLeavesTheKeysOfACompositionAlone() = runComposeUiTest {
        var tags by mutableStateOf(emptyList<String>())
        val keyboard = show { TagInput("Cities", tags, suggestions = cities.map { it.label }, onValuesChange = { tags = it }) }
        field().performClick()
        compose(keyboard, "울")
        for (key in listOf(Key.DirectionDown, Key.DirectionUp, Key.Enter, Key.Escape)) {
            press(key)
            assertEquals(emptyList(), tags, "$key")
            assertEquals("울", text(), "$key")
            assertTrue(lists("서울") && lists("울산"), "$key")
        }
        finish(keyboard)
        // No key of the composition marked a suggestion, so what was typed is the tag.
        press(Key.Enter)
        assertEquals(listOf("울"), tags)
        compose(keyboard, "울")
        finish(keyboard)
        press(Key.DirectionDown)
        press(Key.Enter)
        assertEquals(listOf("울", "서울"), tags)
    }

    // behavior: Popover.leavesEscapeToField
    @Test
    fun aPopoverLeavesTheEscapeOfAFieldInItAlone() = runComposeUiTest {
        var open by mutableStateOf(true)
        var query by mutableStateOf("")
        val keyboard = show {
            Popover("Filter", open, { open = it }, trigger = { Button("Filter", it) }) {
                SearchField("Name", query, { query = it })
            }
        }
        field().performClick()
        compose(keyboard, "울")
        press(Key.Escape)
        assertTrue(open)
        assertEquals("울", query)
        finish(keyboard)
        // The field's own, which empties it, and the next is the popover's.
        press(Key.Escape)
        assertTrue(open)
        assertEquals("", query)
        press(Key.Escape)
        assertEquals(false, open)
    }

    // behavior: TextField.submitsWithReturn
    @Test
    fun enterSubmitsATextFieldWhoseKeyboardHasNoActionOfItsOwn() {
        for (options in listOf(null, KeyboardOptions.Default, KeyboardOptions(imeAction = ImeAction.Default))) {
            runComposeUiTest {
                var sent = 0
                show {
                    if (options == null) {
                        TextField("Name", "Ada", {}, onSubmit = { sent++ })
                    } else {
                        TextField("Name", "Ada", {}, keyboardOptions = options, onSubmit = { sent++ })
                    }
                }
                field().performClick()
                press(Key.Enter)
                assertEquals(1, sent, "$options")
                press(Key.NumPadEnter)
                assertEquals(2, sent, "$options")
            }
        }
    }

    @Test
    fun aTextFieldKeepsTheActionTheAppGivesItsKeyboard() {
        for ((given, submits, shown) in listOf(
            Triple(ImeAction.Unspecified, true, ImeAction.Done),
            Triple(ImeAction.Default, true, ImeAction.Done),
            Triple(ImeAction.Next, true, ImeAction.Next),
            Triple(ImeAction.None, true, ImeAction.None),
            Triple(ImeAction.Unspecified, false, ImeAction.Default),
        )) {
            runComposeUiTest {
                show {
                    TextField(
                        "Name",
                        "",
                        {},
                        keyboardOptions = KeyboardOptions(imeAction = given),
                        onSubmit = if (submits) ({}) else null,
                    )
                }
                assertEquals(shown, field().fetchSemanticsNode().config.getOrNull(SemanticsProperties.ImeAction), "$given")
            }
        }
    }
}
