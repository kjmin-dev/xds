package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertHasClickAction
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isPopup
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.roundToIntRect
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.datetime.LocalDate

/**
 * The fields that hold a choice: groups and disabled options, the control that takes the choice
 * away, and a search that the app does. The web's `test/behavior/choices.ts`.
 */
@OptIn(ExperimentalTestApi::class)
class ChoicesTest {
    // Given out of order: the options of a group are listed together, where its first one is.
    private val places = listOf(
        SelectOption("anywhere", "Anywhere"),
        SelectOption("seoul", "Seoul", group = "Asia"),
        SelectOption("berlin", "Berlin", group = "Europe"),
        SelectOption("osaka", "Osaka", enabled = false, group = "Asia"),
        SelectOption("busan", "Busan", group = "Asia"),
    )

    private val listed = listOf("Anywhere", "# Asia", "Seoul", "Osaka", "Busan", "# Europe", "Berlin")

    private fun ComposeUiTest.show(input: Input = Input.Pointer, content: @Composable () -> Unit) =
        setContent { AcmeTheme(Mode.Light, input) { Column { content() } } }

    private val option = SemanticsMatcher.keyIsDefined(SemanticsProperties.CollectionItemInfo)

    // Not the title of a sheet, which is a heading too.
    private val name = SemanticsMatcher.keyIsDefined(SemanticsProperties.Heading) and (hasText("Asia") or hasText("Europe"))

    private fun SemanticsNode.words() = config.getOrNull(SemanticsProperties.Text)?.firstOrNull()?.text.orEmpty()

    /** What the open list says, line by line, a group's name after a `#`. */
    private fun ComposeUiTest.lines(): List<String> = onAllNodes(option or name).fetchSemanticsNodes()
        .sortedBy { it.positionInRoot.y }
        .map { if (SemanticsProperties.Heading in it.config) "# ${it.words()}" else it.words() }

    private fun ComposeUiTest.row(label: String) = onNode(option and hasText(label))

    private fun ComposeUiTest.field(label: String) =
        onNode(hasContentDescription(label, substring = true) and !hasContentDescription("Clear", substring = true))

    private fun ComposeUiTest.assertClosed() = assertEquals(emptyList(), lines())

    private fun SemanticsNodeInteraction.press(keys: List<Key>) = performKeyInput { keys.forEach { pressKey(it) } }

    /** Presses the keys on the row that has the focus. */
    private fun ComposeUiTest.pressInList(keys: List<Key>) {
        onNode(option and isFocused()).press(keys)
        waitForIdle()
    }

    // behavior: Select.groupsOptions
    @Test
    fun aSelectListsTheOptionsOfAGroupTogetherUnderItsName() {
        for (input in Input.entries) {
            runComposeUiTest {
                show(input) { Select("Place", places, value = "seoul", onValueChange = {}) }
                field("Place").performClick()
                waitForIdle()
                assertEquals(listed, lines(), "$input")
                // A screen reader counts the options, not the names over them.
                val item = row("Berlin").fetchSemanticsNode().config[SemanticsProperties.CollectionItemInfo]
                assertEquals(4, item.rowIndex)
            }
        }
    }

    // behavior: Select.skipsDisabledOptions
    @Test
    fun aDisabledOptionIsPassedOverByTheKeysAndNotChosenByAPress() = runComposeUiTest {
        var place by mutableStateOf<String?>("seoul")
        show { Select("Place", places, place, onValueChange = { place = it }) }
        field("Place").performClick()
        waitForIdle()
        row("Osaka").assertIsNotEnabled()
        row("Seoul").assertIsEnabled()
        row("Osaka").performClick()
        waitForIdle()
        assertEquals("seoul", place)
        assertEquals(listed, lines(), "the list stays open")
        row("Seoul").assertIsFocused()
        // Past the disabled one and the name of the next group.
        pressInList(listOf(Key.DirectionDown))
        row("Busan").assertIsFocused()
        pressInList(listOf(Key.DirectionDown))
        row("Berlin").assertIsFocused()
        pressInList(listOf(Key.DirectionUp, Key.Enter))
        assertEquals("busan", place)
        assertClosed()
    }

    // behavior: Combobox.groupsOptions
    @Test
    fun aComboboxKeepsTheGroupsAsTypingNarrowsThem() {
        for (input in Input.entries) {
            runComposeUiTest {
                show(input) { Combobox("Office", places, value = null, onValueChange = {}) }
                if (input == Input.Touch) field("Office").performClick()
                waitForIdle()
                val text = onNode(hasSetTextAction())
                if (input == Input.Pointer) text.performClick()
                waitForIdle()
                assertEquals(listed, lines(), "$input")
                text.performTextReplacement("b")
                waitForIdle()
                assertEquals(listOf("# Europe", "Berlin", "# Asia", "Busan"), lines(), "$input")
            }
        }
    }

    // behavior: Combobox.skipsDisabledOptions
    @Test
    fun typingTheNameOfADisabledOptionChoosesNothing() = runComposeUiTest {
        var office by mutableStateOf<String?>("berlin")
        show { Combobox("Office", places, office, onValueChange = { office = it }) }
        val text = onNode(hasSetTextAction())
        text.performTextReplacement("osa")
        waitForIdle()
        row("Osaka").assertIsNotEnabled()
        text.press(listOf(Key.Enter))
        row("Osaka").performClick()
        assertEquals("berlin", office)
        text.performTextReplacement("a")
        waitForIdle()
        assertEquals(listOf("Anywhere", "# Asia", "Osaka", "Busan"), lines())
        text.press(listOf(Key.DirectionDown, Key.Enter))
        assertEquals("busan", office)
        text.performTextReplacement("s")
        text.press(listOf(Key.DirectionUp, Key.DirectionUp, Key.Enter))
        assertEquals("seoul", office)
    }

    @Test
    fun theSearchKeyOfTheSheetTakesTheFirstThatCanBeChosen() = runComposeUiTest {
        var office by mutableStateOf<String?>(null)
        show(Input.Touch) { Combobox("Office", places, office, onValueChange = { office = it }) }
        field("Office").performClick()
        waitForIdle()
        onNode(hasSetTextAction()).performTextInput("osa")
        onNode(hasSetTextAction()).performImeAction()
        assertNull(office)
        onNode(hasSetTextAction()).performTextReplacement("s")
        onNode(hasSetTextAction()).performImeAction()
        assertEquals("seoul", office)
    }

    // behavior: RadioGroup.skipsDisabledOptions
    @Test
    fun aDisabledRadioIsPassedOverByTheArrowKeys() = runComposeUiTest {
        var place by mutableStateOf<String?>("berlin")
        val radios = places.map { RadioOption(it.value, it.label, enabled = it.enabled) }
        show { RadioGroup("Destination", radios, place, onValueChange = { place = it }) }
        row("Osaka").assertIsNotEnabled()
        row("Berlin").assertIsEnabled()
        row("Osaka").performClick()
        assertEquals("berlin", place)
        row("Berlin").performClick()
        row("Berlin").press(listOf(Key.DirectionDown))
        assertEquals("busan", place)
        row("Busan").assertIsFocused()
        row("Busan").press(listOf(Key.DirectionUp))
        assertEquals("berlin", place)
    }

    /** Presses the control that empties [label], which has to be large enough to press. */
    private fun ComposeUiTest.clear(label: String, least: Int) {
        val control = onNodeWithContentDescription("Clear $label").assertHasClickAction()
        val size = control.fetchSemanticsNode().size
        val density = density.density
        assertTrue(size.width >= least * density && size.height >= least * density, "$label: $size")
        control.performClick()
        waitForIdle()
        onNodeWithContentDescription("Clear $label").assertDoesNotExist()
    }

    // behavior: Select.clears
    // behavior: Combobox.clears
    // behavior: DatePicker.clears
    // behavior: DateRangePicker.clears
    // behavior: TimePicker.clears
    @Test
    fun theControlInAFieldTakesTheChoiceAwayAndGoesWithIt() {
        for (input in Input.entries) {
            runComposeUiTest {
                val day = LocalDate(2026, 3, 10)
                val heard = mutableListOf<String>()
                var place by mutableStateOf<String?>("seoul")
                var several by mutableStateOf(setOf("seoul", "busan"))
                var office by mutableStateOf<String?>("berlin")
                var offices by mutableStateOf(listOf("berlin"))
                var due by mutableStateOf<LocalDate?>(day)
                var stay by mutableStateOf<DateRange?>(DateRange(day, LocalDate(2026, 3, 12)))
                var time by mutableStateOf<String?>("09:30")
                show(input) {
                    Select("Place", places, place, { place = it }, clearable = true, onClear = { place = null })
                    Select(
                        "Several", places, several, { several = it; heard += "several $it" },
                        clearable = true, onClear = { heard += "several cleared" },
                    )
                    Combobox("Office", places, office, { office = it }, clearable = true, onClear = { office = null })
                    Combobox(
                        "Branches", places, offices, { offices = it; heard += "branches $it" },
                        clearable = true, onClear = { heard += "branches cleared" },
                    )
                    DatePicker("Due", due, { due = it }, clearable = true, onClear = { due = null })
                    DateRangePicker("Stay", stay, { stay = it }, clearable = true, onClear = { stay = null })
                    TimePicker("Time", time, { time = it }, clearable = true, onClear = { time = null })
                    TimePicker("Locked time", "09:30", {}, enabled = false, clearable = true)
                    DatePicker("Locked day", day, {}, enabled = false, clearable = true)
                    Combobox("Locked office", places, "berlin", {}, enabled = false, clearable = true)
                    Select("Plain", places, "seoul", {})
                }
                waitForIdle()
                onNode(hasContentDescription("Clear Locked", substring = true)).assertDoesNotExist()
                onNodeWithContentDescription("Clear Plain").assertDoesNotExist()
                for (label in listOf("Place", "Several", "Office", "Branches", "Due", "Stay", "Time")) {
                    clear(label, least = if (input == Input.Touch) 48 else 24)
                    // Only the choice goes: the field did not open, and keeps the focus.
                    onNode(isPopup() or isDialog()).assertDoesNotExist()
                    if (input == Input.Pointer) field(label).assertIsFocused()
                }
                assertEquals(listOf(null, null, null, null, null), listOf(place, office, due, stay, time))
                assertEquals(
                    listOf("several []", "several cleared", "branches []", "branches cleared"),
                    heard,
                    "a field of several reports its empty list first",
                )
            }
        }
    }

    @Test
    fun aComboboxThatIsClearedListsEveryOptionAgain() = runComposeUiTest {
        var office by mutableStateOf<String?>("berlin")
        show {
            Combobox("Office", places, office, { office = it }, clearable = true, onClear = { office = null })
        }
        val text = onNode(hasSetTextAction())
        // The field opens its list on a press, and not on one on the control in it.
        onNodeWithContentDescription("Clear Office").performMouseInput {
            moveTo(center)
            press()
        }
        waitForIdle()
        onNode(isPopup()).assertDoesNotExist()
        onNodeWithContentDescription("Clear Office").performMouseInput {
            moveTo(Offset(-width.toFloat(), 0f))
            release()
        }
        assertEquals("berlin", office)
        text.performTextReplacement("bus")
        clear("Office", least = 24)
        text.assertTextContains("")
        assertClosed()
        text.press(listOf(Key.DirectionDown))
        waitForIdle()
        assertEquals(listed, lines())
    }

    private val people = listOf("Ada Lovelace", "Adele Goldberg", "Alan Turing", "Grace Hopper")

    /**
     * Who the app's own search finds: one before anything is typed, then who matches, or who is
     * known by another name, which the field's own search would not find.
     */
    private fun found(typed: String) = people
        .filter {
            if (typed.isEmpty()) it == "Alan Turing" else {
                it.lowercase().startsWith(typed) || (typed == "amazing" && it == "Grace Hopper")
            }
        }
        .map { SelectOption(it.substringBefore(' ').lowercase(), it) }

    private val topics = listOf(
        SelectOption("bug", "Bug"),
        SelectOption("cafe", "Café"),
        SelectOption("bugle", "Bugle"),
    )

    // behavior: Combobox.createsOption
    @Test
    fun whatIsTypedAndNamesNoOptionIsMadeOneByAPressOrEnter() {
        for (input in Input.entries) {
            runComposeUiTest {
                val made = mutableListOf<String>()
                val chosen = mutableListOf<String>()
                show(input) { Combobox("Label", topics, "cafe", { chosen += it }, onCreate = { made += it }) }
                val text = onNode(hasSetTextAction())
                fun type(query: String) {
                    if (input == Input.Touch && lines().isEmpty()) field("Label").performClick()
                    waitForIdle()
                    text.performTextReplacement(query)
                    waitForIdle()
                }
                type("bug")
                assertEquals(listOf("Bug", "Bugle"), lines(), "$input")
                type(" CAFE ")
                assertEquals(listOf("Café"), lines(), "$input")
                type(" bu ")
                assertEquals(listOf("Bug", "Bugle", "Create \"bu\""), lines(), "$input")
                row("Create \"bu\"").performClick()
                waitForIdle()
                assertEquals(listOf("bu"), made)
                assertClosed()
                // It chose nothing by itself.
                assertEquals(emptyList(), chosen)
                assertEquals("Café", field("Label").fetchSemanticsNode().config[SemanticsProperties.StateDescription])

                // With nothing else to choose, Enter creates it. Otherwise it is the last to reach.
                type("Chore")
                assertEquals(listOf("Create \"Chore\""), lines(), "$input")
                if (input == Input.Touch) text.performImeAction() else text.press(listOf(Key.Enter))
                waitForIdle()
                assertEquals(listOf("bu", "Chore"), made)
                if (input == Input.Pointer) {
                    type("bu")
                    text.press(listOf(Key.Enter))
                    assertEquals(listOf("bug"), chosen)
                    type("bu")
                    text.press(listOf(Key.DirectionUp, Key.Enter))
                    assertEquals(listOf("bu", "Chore", "bu"), made)
                }
            }
        }
    }

    @Test
    fun aComboboxOfSeveralStaysOpenOnEveryOptionOnceOneIsMade() {
        for (input in Input.entries) {
            runComposeUiTest {
                var options by mutableStateOf(topics)
                var values by mutableStateOf(listOf("bug"))
                val told = mutableListOf<String>()
                show(input) {
                    Combobox(
                        "Labels", options, values, { values = it },
                        onQueryChange = { told += it },
                        onCreate = { name ->
                            options = options + SelectOption(name, name)
                            values = values + name
                        },
                    )
                }
                if (input == Input.Touch) field("Labels").performClick()
                waitForIdle()
                val text = onNode(hasSetTextAction())
                text.performTextReplacement("Go ")
                waitForIdle()
                val offered = row("Create \"Go\"")
                // No box to check, as the options have.
                assertNull(offered.fetchSemanticsNode().config.getOrNull(SemanticsProperties.ToggleableState))
                offered.performClick()
                waitForIdle()
                assertEquals(listOf("bug", "Go"), values)
                assertEquals(listOf("Bug", "Café", "Bugle", "Go"), lines(), "$input")
                assertEquals("", text.fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
                assertEquals(listOf("Go ", ""), told)
                assertEquals(
                    ToggleableState.On,
                    row("Go").fetchSemanticsNode().config[SemanticsProperties.ToggleableState],
                )
            }
        }
    }

    @Test
    fun anAppThatSearchesOffersToCreateOnceItsOptionsAreThere() = runComposeUiTest {
        var loading by mutableStateOf(true)
        show {
            Combobox("Owner", found("a"), null, {}, filter = false, loading = loading, onCreate = {})
        }
        onNode(hasSetTextAction()).performTextInput("Grace")
        waitForIdle()
        assertEquals(listOf("Ada Lovelace", "Alan Turing", "Adele Goldberg").toSet(), lines().toSet())
        loading = false
        waitForIdle()
        assertEquals("Create \"Grace\"", lines().last())
    }

    // behavior: Combobox.leavesTheSearchToTheApp
    @Test
    fun aComboboxWhoseAppSearchesListsItsAnswerSaysThatItWaitsAndKeepsTheChoice() {
        for (input in Input.entries) {
            runComposeUiTest {
                val told = mutableListOf<String>()
                var typed by mutableStateOf("")
                var answered by mutableStateOf("")
                var owner by mutableStateOf<String?>(null)
                show(input) {
                    val waits = typed.isNotEmpty() && typed != answered
                    Combobox(
                        "Owner", if (waits) emptyList() else found(typed), owner, { owner = it },
                        emptyLabel = "Nobody", filter = false, loading = waits,
                        onQueryChange = { told += it; typed = it },
                    )
                }
                val text = onNode(hasSetTextAction())
                val enter = { if (input == Input.Touch) text.performImeAction() else text.press(listOf(Key.Enter)) }
                val open = {
                    if (input == Input.Touch) field("Owner").performClick() else text.performClick()
                    waitForIdle()
                }
                open()
                assertEquals(listOf("Alan Turing"), lines())
                text.performTextReplacement("ad")
                waitForIdle()
                onNodeWithText("Loading").assertExists()
                onNodeWithText("Nobody").assertDoesNotExist()
                // There is nothing to choose yet.
                enter()
                assertNull(owner)
                answered = "ad"
                waitForIdle()
                assertEquals(listOf("Ada Lovelace", "Adele Goldberg"), lines())
                onNodeWithText("Loading").assertDoesNotExist()
                // The first is the one Enter chooses, as when the list searches by itself.
                enter()
                waitForIdle()
                assertEquals("ada", owner)
                // Closed, nothing is typed: the app lists one other person, and the field keeps its name.
                assertEquals(listOf("ad", ""), told)
                assertClosed()
                val shown = field("Owner").fetchSemanticsNode().config
                assertEquals("Ada Lovelace", shown[SemanticsProperties.StateDescription])

                open()
                assertEquals(listOf("Alan Turing"), lines())
                text.performTextReplacement("zed")
                answered = "zed"
                waitForIdle()
                onNodeWithText("Nobody").assertExists()
            }
        }
    }

    @Test
    fun theListIsClosedOnlyOnceForAPressInTheFieldAndTheAppHearsOfEscape() = runComposeUiTest {
        val told = mutableListOf<String>()
        show {
            Combobox("Owner", found("a"), null, {}, filter = false, onQueryChange = { told += it })
        }
        val text = onNode(hasSetTextAction())
        text.performTextInput("a")
        waitForIdle()
        text.performClick()
        waitForIdle()
        assertEquals(listOf("a"), told, "a press in the field leaves the search as it is")
        text.press(listOf(Key.DirectionDown))
        text.performTextInput("l")
        text.press(listOf(Key.Escape))
        waitForIdle()
        assertClosed()
        assertEquals(listOf("a", "al", ""), told)
    }

    @Test
    fun theKeysGoOnFromTheFirstOfAnAnswerThatDoesNotListWhereTheyWere() = runComposeUiTest {
        var typed by mutableStateOf("a")
        var owner by mutableStateOf<String?>(null)
        show { Combobox("Owner", found(typed), owner, { owner = it }, filter = false) }
        val text = onNode(hasSetTextAction())
        text.performTextInput("a")
        text.press(listOf(Key.DirectionDown, Key.DirectionDown))
        typed = "ad"
        waitForIdle()
        text.press(listOf(Key.Enter))
        assertEquals("ada", owner)
    }

    @Test
    fun theChosenOptionsStayInTheOrderTheyWereChosenAsTheAnswersChange() {
        for (input in Input.entries) {
            runComposeUiTest {
                var typed by mutableStateOf("")
                var team by mutableStateOf(emptyList<String>())
                show(input) {
                    Combobox("Team", found(typed), team, { team = it }, filter = false, onQueryChange = { typed = it })
                }
                if (input == Input.Touch) field("Team").performClick()
                waitForIdle()
                val text = onNode(hasSetTextAction())
                for ((search, who) in listOf("amazing" to "Grace Hopper", "ada" to "Ada Lovelace", "al" to "Alan Turing")) {
                    text.performTextReplacement(search)
                    waitForIdle()
                    row(who).performClick()
                    waitForIdle()
                }
                assertEquals(listOf("grace", "ada", "alan"), team, "$input")
                onNode(hasContentDescription("Remove Grace Hopper") and hasClickAction()).assertExists()
                onNode(hasContentDescription("Remove Ada Lovelace") and hasClickAction())
                    .performSemanticsActionClick()
                waitForIdle()
                assertEquals(listOf("grace", "alan"), team, "$input")
            }
        }
    }

    /** A sheet over the tags takes the press of a pointer, which this is not about. */
    private fun SemanticsNodeInteraction.performSemanticsActionClick() {
        fetchSemanticsNode().config[SemanticsActions.OnClick].action?.invoke()
    }

    /** Where the list of a Combobox goes is worked out from this. */
    @Test
    fun aPopupOfAFieldIsPlacedAgainstTheWholeOfItsBox() {
        for (direction in LayoutDirection.entries) {
            runComposeUiTest {
                var anchor = IntRect.Zero
                val position = object : PopupPositionProvider {
                    override fun calculatePosition(
                        anchorBounds: IntRect,
                        windowSize: IntSize,
                        layoutDirection: LayoutDirection,
                        popupContentSize: IntSize,
                    ): IntOffset {
                        anchor = anchorBounds
                        return anchorBounds.bottomLeft
                    }
                }
                show {
                    CompositionLocalProvider(LocalLayoutDirection provides direction) {
                        FieldFrame(
                            label = "Office",
                            value = "",
                            onValueChange = {},
                            modifier = Modifier.padding(40.dp).width(240.dp),
                            labelShown = true,
                            shape = RectangleShape,
                            description = "Where the person works",
                            error = null,
                            placeholder = null,
                            enabled = true,
                            secure = false,
                            keyboardOptions = KeyboardOptions.Default,
                            onSubmit = null,
                            leading = null,
                            trailing = null,
                            multiline = false,
                            rows = 1,
                            maxLength = null,
                            anchored = { Popup(position) { Text("List") } },
                        )
                    }
                }
                waitForIdle()
                val field = onNode(hasSetTextAction()).fetchSemanticsNode().boundsInWindow
                assertEquals(field.roundToIntRect(), anchor, "$direction")
            }
        }
    }

    @Test
    fun aGroupIsHeardAsAHeadingAndParted() = runComposeUiTest {
        show { Select("Place", places, value = null, onValueChange = {}) }
        field("Place").performClick()
        waitForIdle()
        val asia = onNodeWithText("Asia").fetchSemanticsNode().boundsInRoot
        val before = row("Anywhere").fetchSemanticsNode().boundsInRoot
        val first = row("Seoul").fetchSemanticsNode().boundsInRoot
        assertTrue(before.bottom <= asia.top && asia.bottom <= first.top + with(density) { 1.dp.toPx() })
    }
}
