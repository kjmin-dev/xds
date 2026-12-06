package acme.ui

import acme.tokens.DefaultTheme
import acme.tokens.Input
import acme.tokens.Mode
import acme.tokens.colors
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.runSkikoComposeUiTest
import androidx.compose.ui.test.swipe
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.Density
import kotlin.math.roundToInt
import kotlin.test.Test
import kotlin.test.assertEquals

@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class ColorPickerTest {
    private val committed = mutableListOf<String>()
    private val changed = mutableListOf<String>()

    /** A picker whose parent keeps the value it reports, open. */
    private fun ComposeUiTest.open(input: Input, mode: Mode = Mode.Light, start: String = "#3366CC") {
        setContent {
            AcmeTheme(mode, input) {
                var hex by remember { mutableStateOf(start) }
                ColorPicker(
                    "Accent",
                    value = hex,
                    swatches = listOf("#abc"),
                    onValueChange = {
                        changed += it
                        hex = it
                    },
                    onCommit = { committed += it },
                )
            }
        }
        onNodeWithContentDescription("Accent").performClick()
        waitForIdle()
    }

    private fun ComposeUiTest.assertValue(hex: String) {
        waitForIdle()
        onNode(
            hasContentDescription("Accent") and
                SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button),
        ).assert(hasStateDescription(hex))
    }

    private fun ComposeUiTest.dismiss() {
        onNode(SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, "Accent"))
            .performSemanticsAction(SemanticsActions.Dismiss)
        waitForIdle()
        onAllNodesWithContentDescription("Hex color").assertCountEquals(0)
    }

    @Test
    fun closingThePopoverCommitsATypedColorOnce() = runComposeUiTest {
        open(Input.Pointer)
        onNodeWithContentDescription("Hex color").performTextReplacement("#112233")
        // Typing alone changes nothing: the color is taken when the field is left.
        assertEquals(emptyList(), changed)

        onNodeWithContentDescription("Hex color").performKeyInput { pressKey(Key.Escape) }
        waitForIdle()
        onAllNodesWithContentDescription("Hex color").assertCountEquals(0)
        assertValue("#112233")
        assertEquals(listOf("#112233"), changed)
        assertEquals(listOf("#112233"), committed)
    }

    @Test
    fun closingTheSheetCommitsATypedColorOnce() = runComposeUiTest {
        open(Input.Touch)
        onNodeWithContentDescription("Hex color").performTextReplacement("#112233")
        dismiss()
        assertValue("#112233")
        assertEquals(listOf("#112233"), committed)
    }

    @Test
    fun aColorCommittedFromTheKeyboardIsNotCommittedAgainOnClosing() = runComposeUiTest {
        open(Input.Pointer)
        onNodeWithContentDescription("Hex color").performTextReplacement("1a2b3c")
        onNodeWithContentDescription("Hex color").performImeAction()
        assertValue("#1A2B3C")
        onNodeWithContentDescription("Hex color").assertTextEquals("#1A2B3C")
        assertEquals(listOf("#1A2B3C"), committed)

        dismiss()
        assertEquals(listOf("#1A2B3C"), committed)
    }

    @Test
    fun whatIsNotAColorIsDroppedOnClosing() = runComposeUiTest {
        open(Input.Pointer)
        onNodeWithContentDescription("Hex color").performTextReplacement("#12")
        dismiss()
        assertValue("#3366CC")
        assertEquals(emptyList(), changed)
        assertEquals(emptyList(), committed)

        onNodeWithContentDescription("Accent").performClick()
        waitForIdle()
        onNodeWithContentDescription("Hex color").assertTextEquals("#3366CC")
    }

    @Test
    fun aSwatchPressedWithTheMouseWhileTypingIsTheColorThatStays() = runComposeUiTest {
        open(Input.Pointer)
        onNodeWithContentDescription("Hex color").performTextReplacement("#112233")
        onNodeWithContentDescription("#AABBCC").performMouseInput { click() }

        // The press takes the focus from the field, which takes what was typed, and then the
        // swatch is chosen: the later one stays.
        assertValue("#AABBCC")
        onNodeWithContentDescription("Hex color").assertTextEquals("#AABBCC")
        assertEquals(listOf("#112233", "#AABBCC"), committed)
        dismiss()
        assertValue("#AABBCC")
        assertEquals(listOf("#112233", "#AABBCC"), committed)
    }

    @Test
    fun aSwatchTappedWhileTypingIsTheColorThatStays() = runComposeUiTest {
        open(Input.Touch)
        onNodeWithContentDescription("Hex color").performTextReplacement("#112233")
        onNodeWithContentDescription("#AABBCC").performTouchInput { click() }

        assertValue("#AABBCC")
        onNodeWithContentDescription("Hex color").assertTextEquals("#AABBCC")
        assertEquals(listOf("#112233", "#AABBCC"), committed)
        dismiss()
        assertValue("#AABBCC")
        assertEquals(listOf("#112233", "#AABBCC"), committed)
    }

    @Test
    fun aDragOverTheAreaWhileTypingDropsWhatWasTypedAndCommitsOnce() = runComposeUiTest {
        open(Input.Touch)
        onNodeWithContentDescription("Hex color").performTextReplacement("#112233")
        onNodeWithContentDescription("Color area").performTouchInput {
            swipe(Offset(width * 0.2f, height * 0.2f), Offset(width * 0.8f, height * 0.6f))
        }
        waitForIdle()

        assertEquals(1, committed.size)
        val picked = committed.single()
        assertEquals(picked, changed.last())
        assertValue(picked)
        onNodeWithContentDescription("Hex color").assertTextEquals(picked)
        dismiss()
        assertValue(picked)
        assertEquals(listOf(picked), committed)
    }

    @Test
    fun eachGestureOnAnAreaCommitsOnce() = runComposeUiTest {
        open(Input.Touch)
        onNodeWithContentDescription("Color area").performTouchInput { click(Offset(width * 0.25f, height * 0.25f)) }
        waitForIdle()
        assertEquals(1, committed.size)
        onNodeWithContentDescription("Hue").performTouchInput {
            swipe(Offset(width * 0.1f, centerY), Offset(width * 0.9f, centerY))
        }
        waitForIdle()
        assertEquals(2, committed.size)
        onNodeWithContentDescription("#AABBCC").performClick()
        assertEquals(3, committed.size)
        assertEquals("#AABBCC", committed.last())
    }

    @Test
    fun theThumbsAreOutlinedInALightLineInsideADarkOne() {
        // The same in both modes: the two tones are there for the color under the thumb, which
        // the mode does not change.
        for (mode in listOf(Mode.Light, Mode.Dark)) {
            // Enough pixels to a line that its middle is not blended with its neighbors, in a
            // window with room for the popover at that scale.
            val density = 4f
            runSkikoComposeUiTest(Size(2400f, 2400f), Density(density)) {
                open(Input.Pointer, mode, start = "#FF0000")
                val colors = DefaultTheme.colors(mode)
                val radius = DefaultTheme.space.s2.value * density
                val line = DefaultTheme.border.widthThin.value * density

                // Pure red is the area's top end corner and the start of the hue track, so half
                // of each thumb is outside its box: the half inside is looked at.
                val area = onNodeWithContentDescription("Color area").captureToImage().toPixelMap()
                fun areaAt(distance: Float): Color {
                    val along = distance * 0.7071f
                    return area[(area.width - 1 - along).roundToInt(), along.roundToInt()]
                }
                assertEquals(colors.colorPickerThumbDark, areaAt(radius + line / 2), "$mode area, outer line")
                assertEquals(colors.colorPickerThumbLight, areaAt(radius - line / 2), "$mode area, inner line")
                assertEquals(Color.Red, areaAt(radius - line * 2), "$mode area, fill")

                val hue = onNodeWithContentDescription("Hue").captureToImage().toPixelMap()
                fun hueAt(distance: Float) = hue[distance.roundToInt(), hue.height / 2]
                assertEquals(colors.colorPickerThumbDark, hueAt(radius + line / 2), "$mode hue, outer line")
                assertEquals(colors.colorPickerThumbLight, hueAt(radius - line / 2), "$mode hue, inner line")
                assertEquals(Color.Red, hueAt(radius - line * 2), "$mode hue, fill")
            }
        }
    }
}
