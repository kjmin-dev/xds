package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.isPopup
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.v2.runComposeUiTest
import kotlinx.datetime.DateTimeUnit
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.plus
import kotlinx.datetime.todayIn
import java.util.Locale
import kotlin.test.AfterTest
import kotlin.test.BeforeTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.time.Clock

/** What the options of these components do, which their names in the contract do not say. */
@OptIn(ExperimentalTestApi::class)
class OptionsBehaviorTest {
    private val locale = Locale.getDefault()

    /** Times and days are written as the platform's locale does. */
    @BeforeTest
    fun english() = Locale.setDefault(Locale.US)

    @AfterTest
    fun restore() = Locale.setDefault(locale)

    private fun ComposeUiTest.show(input: Input = Input.Pointer, content: @Composable () -> Unit) =
        setContent { AcmeTheme(Mode.Light, input, content = content) }

    private fun ComposeUiTest.assertGone(text: String) = onNodeWithText(text).assertDoesNotExist()

    // behavior: CopyButton.confirmsCopy
    @Test
    fun aCopyIsConfirmedForAWhile() = runComposeUiTest {
        val copies = mutableListOf<String>()
        mainClock.autoAdvance = false
        show { CopyButton("xds doctor", "Copy command", "Done", copiedDuration = 3000L, onCopy = { copies += it }) }
        mainClock.advanceTimeByFrame()
        onNodeWithText("Copy command").performClick()
        mainClock.advanceTimeBy(100)
        onNodeWithText("Done").assertExists()
        assertGone("Copy command")
        assertEquals(listOf("xds doctor"), copies)
        mainClock.advanceTimeBy(2500)
        onNodeWithText("Done").assertExists()
        mainClock.advanceTimeBy(600)
        onNodeWithText("Copy command").assertExists()
        assertGone("Done")
    }

    /** The field of a picker, which reads its name and its value as one. */
    private fun ComposeUiTest.openField(name: String) {
        onNodeWithContentDescription(name, substring = true).performClick()
        waitForIdle()
    }

    // behavior: DateTimePicker.picksDateAndTime
    @Test
    fun aDayAndATimeAreReportedAsOneValue() = runComposeUiTest {
        val reported = mutableListOf<String>()
        var value by mutableStateOf("2026-03-10T09:30")
        show { DateTimePicker("Publish", value, onValueChange = { reported += it; value = it }) }
        openField("Publish date")
        onNodeWithContentDescription("March 12, 2026", substring = true).performClick()
        waitForIdle()
        openField("Publish time")
        onNodeWithText("10:00 AM").performClick()
        waitForIdle()
        assertEquals(listOf("2026-03-12T09:30", "2026-03-12T10:00"), reported)
    }

    @Test
    fun aTimeWithoutADayTakesTodayAndADayWithoutATimeTakesNine() {
        val reported = mutableListOf<String>()
        runComposeUiTest {
            show { DateTimePicker("Publish", step = 60, onValueChange = { reported += it }) }
            openField("Publish time")
            onNodeWithText("1:00 AM").performClick()
        }
        assertEquals("${Clock.System.todayIn(TimeZone.currentSystemDefault())}T01:00", reported.single())
        val day = LocalDate(2026, 3, 12)
        assertEquals("2026-03-12T09:00", dateTimeOf(day, null, today = LocalDate(2026, 1, 1), min = null, max = null))
    }

    // behavior: Calendar.keepsUnavailableDays
    // behavior: DatePicker.keepsUnavailableDays
    @Test
    fun aDayThatIsUnavailableIsChosenByNeitherAPressNorAKey() {
        val calendars = listOf<@Composable (LocalDate, (LocalDate) -> Unit, (LocalDate) -> Boolean) -> Unit>(
            { day, choose, booked -> Calendar("Due", day, choose, isDateUnavailable = booked) },
            { day, choose, booked ->
                DatePickerField(
                    "Due", day, choose, Modifier, min = null, max = null, placeholder = null, description = null,
                    error = null, enabled = true, previousLabel = "Previous", nextLabel = "Next", initiallyOpen = true,
                    isDateUnavailable = booked,
                )
            },
        )
        for (calendar in calendars) {
            runComposeUiTest {
                val chosen = mutableListOf<LocalDate>()
                val day = LocalDate(2026, 3, 17)
                show { calendar(day, { chosen += it }, { it == LocalDate(2026, 3, 18) }) }
                waitForIdle()
                fun day(number: Int) = onNodeWithContentDescription("March $number, 2026", substring = true)
                day(18).assertIsNotEnabled()
                day(18).performClick()
                assertEquals(emptyList(), chosen)
                // The keys go over it, and choose nothing on it.
                day(17).requestFocus()
                day(17).performKeyInput { pressKey(Key.DirectionRight) }
                waitForIdle()
                day(18).assertIsFocused()
                day(18).performKeyInput { pressKey(Key.Enter) }
                assertEquals(emptyList(), chosen)
                day(18).performKeyInput { pressKey(Key.DirectionRight) }
                waitForIdle()
                day(19).performKeyInput { pressKey(Key.Enter) }
                assertEquals(listOf(LocalDate(2026, 3, 19)), chosen)
            }
        }
    }

    // behavior: DateTimePicker.keepsUnavailableDays
    @Test
    fun aTimeChosenFirstIsOfTheFirstDayThatCanBeChosen() {
        val booked = listOf(LocalDate(2026, 3, 18), LocalDate(2026, 3, 19))
        fun first(day: Int, min: String? = null, max: String? = null) =
            firstDayToChoose(LocalDate(2026, 3, day), min, max) { it in booked }
        assertEquals(LocalDate(2026, 3, 18), firstDayToChoose(LocalDate(2026, 3, 18), null, null, null))
        assertEquals(LocalDate(2026, 3, 17), first(17))
        assertEquals(LocalDate(2026, 3, 20), first(18))
        // From the first day that min allows, and never past max.
        assertEquals(LocalDate(2026, 3, 20), first(1, min = "2026-03-18T10:00"))
        assertNull(first(18, max = "2026-03-19T10:00"))
        // Today outside of them is held to the closest moment, as without a day that is booked.
        val past = first(28, max = "2026-03-12T10:00")
        assertEquals("2026-03-12T10:00", dateTimeOf(past, "20:00", LocalDate(2026, 3, 28), null, "2026-03-12T10:00"))
        assertNull(firstDayToChoose(LocalDate(2026, 3, 18), null, null) { true })

        val today = Clock.System.todayIn(TimeZone.currentSystemDefault())
        val reported = mutableListOf<String>()
        runComposeUiTest {
            show { DateTimePicker("Publish", step = 60, isDateUnavailable = { it == today }, onValueChange = { reported += it }) }
            openField("Publish time")
            onNodeWithText("1:00 AM").performClick()
        }
        assertEquals("${today.plus(1, DateTimeUnit.DAY)}T01:00", reported.single())
    }

    // behavior: DateTimePicker.staysInRange
    @Test
    fun nothingOutsideItsRangeIsOfferedOrReported() = runComposeUiTest {
        val reported = mutableListOf<String>()
        var value by mutableStateOf("2026-03-11T08:00")
        show {
            DateTimePicker(
                "Publish", value, min = "2026-03-10T10:00", max = "2026-03-12T16:00", step = 60,
                onValueChange = { reported += it; value = it },
            )
        }
        // Between the first day and the last, every time is offered.
        openField("Publish time")
        onNodeWithText("7:00 AM").performClick()
        waitForIdle()
        openField("Publish date")
        onNodeWithContentDescription("March 13, 2026", substring = true).assertIsNotEnabled()
        onNodeWithContentDescription("March 9, 2026", substring = true).assertIsNotEnabled()
        onNodeWithContentDescription("March 10, 2026", substring = true).performClick()
        waitForIdle()
        // Seven in the morning is before the first moment of that day.
        assertEquals(listOf("2026-03-11T07:00", "2026-03-10T10:00"), reported)
        openField("Publish time")
        assertGone("9:00 AM")
        onNodeWithText("11:00 AM").assertExists()
    }

    @Test
    fun aBoundLimitsTheTimesOfItsOwnDay() {
        val (min, max) = "2026-03-10T10:00" to "2026-03-12T16:00"
        assertEquals("10:00" to null, timesOn(LocalDate(2026, 3, 10), min, max))
        assertEquals(null to null, timesOn(LocalDate(2026, 3, 11), min, max))
        assertEquals(null to "16:00", timesOn(LocalDate(2026, 3, 12), min, max))
        assertEquals(null to null, timesOn(null, min, max))
        val today = LocalDate(2026, 1, 1)
        // Today is before the range, and so is the time alone.
        assertEquals("2026-03-10T10:00", dateTimeOf(null, "12:00", today, min, max))
        assertEquals("2026-03-12T16:00", dateTimeOf(LocalDate(2026, 3, 12), "18:30", today, min, max))
        // A bound that is a day alone holds all of it.
        assertEquals("2026-03-12T23:00", dateTimeOf(LocalDate(2026, 3, 12), "23:00", today, null, "2026-03-12"))
    }

    // behavior: DateTimePicker.clears
    @Test
    fun oneControlTakesTheDayAndTheTimeAway() {
        for (input in Input.entries) for (kept in listOf(true, false)) {
            runComposeUiTest {
                var value by mutableStateOf<String?>(null)
                var cleared = 0
                show(input) {
                    DateTimePicker(
                        "Publish", if (kept) value else null, use24Hour = true, placeholder = "No day",
                        onValueChange = { value = it }, clearable = true, onClear = { cleared++; value = null },
                    )
                }
                val clear = onNode(hasContentDescription("Clear", substring = true))
                clear.assertDoesNotExist()
                openField("Publish time")
                onNodeWithText("00:30").performClick()
                waitForIdle()
                val day = "${Clock.System.todayIn(TimeZone.currentSystemDefault())}"
                assertEquals("${day}T00:30", value)
                onNodeWithContentDescription("Clear Publish date").performClick()
                waitForIdle()
                assertEquals(1, cleared)
                clear.assertDoesNotExist()
                onNodeWithText("00:30").assertDoesNotExist()
                // The field says what is chosen as its state, and has none now.
                val field = onNodeWithContentDescription("Publish date", substring = true)
                field.assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.StateDescription)) {
                    "$input, kept by the app: $kept"
                }
                if (input == Input.Pointer) field.assertIsFocused()
                // Only what was chosen goes: the calendar did not open.
                onNode(isPopup() or isDialog()).assertDoesNotExist()
            }
        }
        runComposeUiTest {
            show { DateTimePicker("Publish", "2026-03-10T09:30", enabled = false, clearable = true) }
            onNode(hasContentDescription("Clear", substring = true)).assertDoesNotExist()
        }
    }

    // behavior: DateTimePicker.hourCycle
    @Test
    fun use24HourWritesTheTimesOnA24HourClock() {
        for ((use24Hour, shown, other) in listOf(Triple(true, "14:30", "15:00"), Triple(false, "2:30 PM", "3:00 PM"))) {
            runComposeUiTest {
                val reported = mutableListOf<String>()
                show { DateTimePicker("Publish", "2026-03-10T14:30", use24Hour = use24Hour, onValueChange = { reported += it }) }
                onNodeWithContentDescription("Publish time", substring = true).assert(hasStateDescription(shown))
                openField("Publish time")
                onNodeWithText(other).performScrollTo().performClick()
                assertEquals(listOf("2026-03-10T15:00"), reported)
            }
        }
    }

    private fun ComposeUiTest.field() = onNodeWithContentDescription("Skills")

    // behavior: TagInput.addsTyped
    @Test
    fun whatIsTypedBecomesATag() = runComposeUiTest {
        var tags by mutableStateOf(listOf("Rust"))
        var duplicates by mutableStateOf(false)
        show { TagInput("Skills", tags, maxTags = 5, allowDuplicates = duplicates, onValuesChange = { tags = it }) }
        field().performTextInput(" Kotlin ")
        field().performKeyInput { pressKey(Key.Enter) }
        assertEquals(listOf("Rust", "Kotlin"), tags)
        field().performTextInput("Swift,")
        assertEquals(listOf("Rust", "Kotlin", "Swift"), tags)
        // The keyboard on a screen has its own key for it.
        field().performTextInput("Dart")
        field().performImeAction()
        assertEquals(listOf("Rust", "Kotlin", "Swift", "Dart"), tags)

        // One that is there already is refused, whatever its case, and stays to be edited.
        field().performTextInput("RUST")
        field().performKeyInput { pressKey(Key.Enter) }
        assertEquals(4, tags.size)
        onNodeWithText("RUST").assertExists()
        duplicates = true
        waitForIdle()
        field().performKeyInput { pressKey(Key.Enter) }
        assertEquals(listOf("Rust", "Kotlin", "Swift", "Dart", "RUST"), tags)
        waitForIdle()
        field().assertIsNotEnabled()
    }

    @Test
    fun aTagIsRemovedByAPressThatSaysSoOrByBackspace() = runComposeUiTest {
        var tags by mutableStateOf(listOf("Rust", "Kotlin", "Swift"))
        show { TagInput("Skills", tags, removeLabel = "Take away {name}", onValuesChange = { tags = it }) }
        onNodeWithContentDescription("Take away Kotlin").performClick()
        assertEquals(listOf("Rust", "Swift"), tags)
        field().performClick()
        field().performKeyInput { pressKey(Key.Backspace) }
        assertEquals(listOf("Rust"), tags)
    }

    @Test
    fun theEnterThatEndsACompositionAddsNoTag() = runComposeUiTest {
        val keyboard = InputMethod()
        var tags by mutableStateOf(emptyList<String>())
        show { keyboard.Host { TagInput("Skills", tags, onValuesChange = { tags = it }) } }
        field().performClick()
        runOnIdle { keyboard.compose("한글") }
        field().performKeyInput { pressKey(Key.Enter) }
        waitForIdle()
        assertEquals(emptyList(), tags)
        runOnIdle { keyboard.finish() }
        field().performKeyInput { pressKey(Key.Enter) }
        waitForIdle()
        assertEquals(listOf("한글"), tags)
    }

    // behavior: TagInput.suggests
    @Test
    fun suggestionsFollowWhatIsTypedAndAreAdded() {
        for (input in Input.entries) {
            runComposeUiTest {
                var tags by mutableStateOf(listOf("rust"))
                show(input) {
                    TagInput("Skills", tags, suggestions = listOf("Rust", "Kotlin", "Swift", "Script"), onValuesChange = { tags = it })
                }
                assertGone("Kotlin")
                field().performClick()
                waitForIdle()
                // Another press in the field moves the caret, and leaves the list open.
                field().performClick()
                waitForIdle()
                // Those chosen already are left out.
                assertGone("Rust")
                onNodeWithText("Kotlin").assertExists()
                field().performTextInput("S")
                assertGone("Kotlin")
                onNodeWithText("Swift").performClick()
                waitForIdle()
                assertEquals(listOf("rust", "Swift"), tags)
                // The focus stays, with an empty field and what is left to choose.
                field().assertIsFocused()
                onNodeWithText("Kotlin").assertExists()
                onNodeWithText("Script").assertExists()
            }
        }
    }

    @Test
    fun theKeysMoveThroughTheSuggestions() = runComposeUiTest {
        var tags by mutableStateOf(emptyList<String>())
        show { TagInput("Skills", tags, suggestions = listOf("Kotlin", "Swift", "Script"), onValuesChange = { tags = it }) }
        fun press(keys: List<Key>) {
            field().performKeyInput { keys.forEach { pressKey(it) } }
            waitForIdle()
        }
        field().performClick()
        press(listOf(Key.DirectionDown, Key.DirectionDown))
        field().assert(hasStateDescription("Swift"))
        press(listOf(Key.DirectionUp, Key.Enter))
        assertEquals(listOf("Kotlin"), tags)
        // Escape closes the list and keeps the text, which Enter then adds as it is.
        field().performTextInput("s")
        waitForIdle()
        onNodeWithText("Script").assertExists()
        press(listOf(Key.Escape))
        assertGone("Script")
        press(listOf(Key.Enter))
        assertEquals(listOf("Kotlin", "s"), tags)
    }

    @Test
    fun suggestionsLeaveOutWhatCannotBeAdded() {
        val all = listOf("Rust", "Kotlin")
        assertEquals(listOf("Kotlin"), matchTags(all, "", listOf("rust"), allowDuplicates = false))
        assertEquals(all, matchTags(all, "", listOf("rust"), allowDuplicates = true))
        assertEquals(listOf("Rust"), matchTags(all, " RU ", emptyList(), allowDuplicates = false))
        assertNull(addTag(listOf("a"), "b", maxTags = 1, allowDuplicates = false))
        runComposeUiTest {
            show { TagInput("Skills", listOf("a"), suggestions = all, maxTags = 1) }
            field().performClick()
            waitForIdle()
            assertGone("Kotlin")
        }
    }

    private val columns = listOf(TableColumn("name", "Name"))
    private val people = List(5) { TableRow("$it", listOf("Person $it")) }

    // behavior: Table.selectsRows
    @Test
    fun rowsAreSelectedOneByOneAndTogether() = runComposeUiTest {
        var selected by mutableStateOf(listOf("9"))
        show {
            Table(
                "People", columns, people, selectable = true, selectedRows = selected, selectAllLabel = "Every row",
                selectRowLabel = "Pick", onSelectedRowsChange = { selected = it }, pageSize = 3,
            )
        }
        fun press(name: String) {
            // Its name is on it as text or as a description.
            onNode(hasText(name) or hasContentDescription(name)).performClick()
            waitForIdle()
        }
        press("Pick Person 1")
        assertEquals(listOf("9", "1"), selected)
        press("Pick Person 1")
        assertEquals(listOf("9"), selected)
        // The rows of this page, beside what is selected elsewhere.
        press("Every row")
        assertEquals(setOf("9", "0", "1", "2"), selected.toSet())
        press("Every row")
        assertEquals(listOf("9"), selected)
    }

    // behavior: Table.paginates
    @Test
    fun aPageOfRowsIsShownAndAnotherAskedFor() {
        runComposeUiTest {
            // Without a page the table keeps its own.
            val asked = mutableListOf<Int>()
            show { Table("People", columns, people, pageSize = 2, onPageChange = { asked += it }) }
            onNodeWithText("Person 1").assertExists()
            assertGone("Person 2")
            onNodeWithContentDescription("3", substring = true).performClick()
            waitForIdle()
            assertEquals(listOf(3), asked)
            onNodeWithText("Person 4").assertExists()
            assertGone("Person 1")
        }
        runComposeUiTest {
            // With one, the app moves it; with a total, the rows are the page already.
            val asked = mutableListOf<Int>()
            show { Table("People", columns, people, page = 2, pageSize = 5, totalRows = 20, onPageChange = { asked += it }) }
            people.forEach { onNodeWithText(it.cells[0]).assertExists() }
            onNodeWithContentDescription("4", substring = true).performClick()
            waitForIdle()
            assertEquals(listOf(4), asked)
            people.forEach { onNodeWithText(it.cells[0]).assertExists() }
        }
    }
}
