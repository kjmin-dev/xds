package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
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
    fun codeCompletionOnlyFollowsUserEdits() = runComposeUiTest {
        var code by mutableStateOf("")
        var completions = 0
        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                PinInput("Code", code, { code = it }, length = 4, onComplete = { completions++ })
            }
        }
        onNodeWithContentDescription("Code").performTextReplacement("0a123")
        assertEquals("0123", code)
        assertEquals(1, completions)
        waitForIdle()
        assertEquals(1, completions)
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
                        StepItem("b", "Delivery", error = "Address required"),
                    ),
                    "a",
                    onValueChange = { requested = it },
                )
            }
        }
        onNodeWithText("Delivery").performClick()
        assertEquals("b", requested)
    }
}
