package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.v2.runComposeUiTest
import kotlin.test.Test
import kotlin.test.assertEquals

@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class NewComponentsBehaviorTest {
    @Test
    fun checkboxGroupReportsOptionOrder() = runComposeUiTest {
        var values by mutableStateOf(emptyList<String>())
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                CheckboxGroup(
                    "Channels",
                    listOf(CheckboxOption("a", "Alpha"), CheckboxOption("b", "Beta")),
                    values,
                    { values = it },
                )
            }
        }
        onNodeWithText("Beta").performClick()
        onNodeWithText("Alpha").performClick()
        assertEquals(listOf("a", "b"), values)
    }

    @Test
    fun numberButtonsStepPreciselyAndCodeAutofillPreservesZeroes() = runComposeUiTest {
        var value by mutableStateOf<Double?>(0.1)
        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                NumberField("Quantity", value, { value = it }, step = 0.2)
            }
        }
        onNodeWithContentDescription("Increase").performClick()
        assertEquals(0.3, value)
    }

    @Test
    fun numberFieldPreservesMidTypingDraftAndTracksExternalResetsOnCommit() = runComposeUiTest {
        var value by mutableStateOf<Double?>(null)
        val commits = mutableListOf<Double?>()
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                NumberField(
                    "Amount",
                    value,
                    { value = it },
                    onCommit = { commits.add(it) },
                )
            }
        }
        val field = onNodeWithContentDescription("Amount")
        field.performTextReplacement("1.")
        assertEquals(1.0, value)
        field.assertTextContains("1.")

        field.performTextReplacement("1.5")
        field.performImeAction()
        assertEquals(1.5, value)
        assertEquals(listOf<Double?>(1.5), commits)

        // External reset syncs both draft and committed baseline.
        value = 10.0
        waitForIdle()
        field.assertTextContains("10")

        // Committing without edits after external reset should not spuriously fire onCommit.
        field.performImeAction()
        assertEquals(listOf<Double?>(1.5), commits)

        // Editing back to the previous committed value (1.5) should fire onCommit again.
        field.performTextReplacement("1.5")
        field.performImeAction()
        assertEquals(listOf<Double?>(1.5, 1.5), commits)
    }

    @Test
    fun codeCompletionOnlyFollowsUserEdits() = runComposeUiTest {
        var code by mutableStateOf("")
        var completions = 0
        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                PinInput("Code", code, { code = it }, length = 4, onComplete = { completions++ })
            }
        }
        val field = onNodeWithContentDescription("Code")
        field.performTextReplacement("0a123")
        assertEquals("0123", code)
        assertEquals(1, completions)
        waitForIdle()
        assertEquals(1, completions)

        // Inserting a single extra char into a full code should not truncate the trailing digit.
        field.performTextReplacement("90123")
        assertEquals("0123", code)
        assertEquals(1, completions)

        // Pasting a whole new code replaces it and fires completion.
        field.performTextReplacement("5678")
        assertEquals("5678", code)
        assertEquals(2, completions)
    }

    @Test
    fun stepsRequestNavigationAndLeaveValidationToOwner() = runComposeUiTest {
        var requested: String? = null
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Steps(
                    "Flow",
                    listOf(
                        StepItem("a", "Account"),
                        StepItem("b", "Delivery", completed = true, error = "Address required"),
                    ),
                    "a",
                    onValueChange = { requested = it },
                )
            }
        }
        onNodeWithText("Completed").assertDoesNotExist()
        onNodeWithText("Delivery").performClick()
        assertEquals("b", requested)
    }
}
