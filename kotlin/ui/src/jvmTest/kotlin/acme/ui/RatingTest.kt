package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.SemanticsPropertyKey
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.LayoutDirection
import kotlin.test.Test
import kotlin.test.assertEquals

@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class RatingTest {
    private fun has(key: SemanticsPropertyKey<*>) = SemanticsMatcher("has ${key.name}") { key in it.config }

    private fun hasNo(key: SemanticsPropertyKey<*>) = SemanticsMatcher("has no ${key.name}") { key !in it.config }

    private fun hasRange(current: Float, max: Float, steps: Int) =
        SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(current, 0f..max, steps))

    /**
     * A tap on the [star]th star, counted from the start of the row, [part] of the way through it
     * in reading order.
     */
    private fun SemanticsNodeInteraction.tap(star: Int, part: Float, of: Int = 5, rtl: Boolean = false) =
        performTouchInput {
            val along = width * (star + part) / of
            click(Offset(if (rtl) width - along else along, centerY))
        }

    private fun ComposeUiTest.show(
        direction: LayoutDirection = LayoutDirection.Ltr,
        rating: @androidx.compose.runtime.Composable () -> Unit,
    ) {
        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                CompositionLocalProvider(LocalLayoutDirection provides direction, content = rating)
            }
        }
    }

    @Test
    fun aTapChoosesTheHalfOfTheStarItLandsOn() = runComposeUiTest {
        val changes = mutableListOf<Float>()
        show { Rating("Review", allowHalf = true, onValueChange = { changes += it }) }
        val stars = onNodeWithContentDescription("Review")

        stars.tap(star = 2, part = 0.25f)
        stars.assert(hasRange(2.5f, 5f, 9))
        stars.tap(star = 2, part = 0.75f)
        stars.tap(star = 0, part = 0.25f)
        // The value it already has is not a change.
        stars.tap(star = 0, part = 0.25f)
        assertEquals(listOf(2.5f, 3f, 0.5f), changes)
    }

    @Test
    fun aTapChoosesTheWholeStarWithoutHalves() = runComposeUiTest {
        val changes = mutableListOf<Float>()
        show { Rating("Review", onValueChange = { changes += it }) }
        val stars = onNodeWithContentDescription("Review")

        stars.tap(star = 2, part = 0.25f)
        stars.tap(star = 4, part = 0.75f)
        assertEquals(listOf(3f, 5f), changes)
        stars.assert(hasRange(5f, 5f, 4))
    }

    @Test
    fun theHalvesFollowTheReadingDirection() = runComposeUiTest {
        val changes = mutableListOf<Float>()
        show(LayoutDirection.Rtl) { Rating("Review", allowHalf = true, onValueChange = { changes += it }) }
        val stars = onNodeWithContentDescription("Review")

        // The first star is at the right, and its first half is its right one.
        stars.tap(star = 0, part = 0.25f, rtl = true)
        stars.tap(star = 0, part = 0.75f, rtl = true)
        stars.tap(star = 3, part = 0.25f, rtl = true)
        assertEquals(listOf(0.5f, 1f, 3.5f), changes)
    }

    @Test
    fun theKeysStepToTheEndsAndStopThere() = runComposeUiTest {
        val changes = mutableListOf<Float>()
        show { Rating("Review", allowHalf = true, onValueChange = { changes += it }) }
        val stars = onNodeWithContentDescription("Review")
        stars.performSemanticsAction(SemanticsActions.RequestFocus)

        stars.performKeyInput { pressKey(Key.DirectionRight) }
        stars.performKeyInput { pressKey(Key.DirectionRight) }
        stars.performKeyInput { pressKey(Key.DirectionLeft) }
        stars.performKeyInput { pressKey(Key.MoveEnd) }
        stars.performKeyInput { pressKey(Key.DirectionRight) }
        stars.performKeyInput { pressKey(Key.MoveHome) }
        stars.performKeyInput { pressKey(Key.DirectionLeft) }
        assertEquals(listOf(0.5f, 1f, 0.5f, 5f, 0f), changes)
    }

    @Test
    fun theArrowKeysFollowTheReadingDirection() = runComposeUiTest {
        val changes = mutableListOf<Float>()
        show(LayoutDirection.Rtl) { Rating("Review", onValueChange = { changes += it }) }
        val stars = onNodeWithContentDescription("Review")
        stars.performSemanticsAction(SemanticsActions.RequestFocus)

        stars.performKeyInput { pressKey(Key.DirectionLeft) }
        stars.performKeyInput { pressKey(Key.DirectionLeft) }
        stars.performKeyInput { pressKey(Key.DirectionRight) }
        assertEquals(listOf(1f, 2f, 1f), changes)
    }

    @Test
    fun aScreenReaderHearsTheValueOutOfTheMaximumAndSetsIt() = runComposeUiTest {
        val changes = mutableListOf<Float>()
        show { Rating("Review", allowHalf = true, onValueChange = { changes += it }) }
        val stars = onNodeWithContentDescription("Review")

        stars.assert(hasStateDescription("0 / 5")).assert(hasRange(0f, 5f, 9))
        stars.performSemanticsAction(SemanticsActions.SetProgress) { it(3.5f) }
        stars.assert(hasStateDescription("3.5 / 5")).assert(hasRange(3.5f, 5f, 9))
        // What lies between two steps goes to the closer one, and past the end to the end.
        stars.performSemanticsAction(SemanticsActions.SetProgress) { it(3.8f) }
        stars.assert(hasStateDescription("4 / 5"))
        stars.performSemanticsAction(SemanticsActions.SetProgress) { it(9f) }
        stars.assert(hasStateDescription("5 / 5"))
        assertEquals(listOf(3.5f, 4f, 5f), changes)
    }

    @Test
    fun aReadOnlyRatingSaysItsValueAndTakesNoInput() = runComposeUiTest {
        val changes = mutableListOf<Float>()
        show { Rating("Average", value = 3.5f, allowHalf = true, readOnly = true, onValueChange = { changes += it }) }
        val stars = onNodeWithContentDescription("Average")

        stars
            .assert(hasStateDescription("3.5 / 5"))
            .assert(hasRange(3.5f, 5f, 9))
            // Nothing is unavailable about it: it only is not a control.
            .assert(hasNo(SemanticsProperties.Disabled))
            .assert(hasNo(SemanticsActions.SetProgress))
            .assert(hasNo(SemanticsProperties.Focused))
        stars.tap(star = 0, part = 0.75f)
        assertEquals(emptyList(), changes)
    }

    @Test
    fun aDisabledRatingSaysSoAndTakesNoInput() = runComposeUiTest {
        val changes = mutableListOf<Float>()
        show { Rating("Unavailable", value = 2f, enabled = false, onValueChange = { changes += it }) }
        val stars = onNodeWithContentDescription("Unavailable")

        stars
            .assert(hasStateDescription("2 / 5"))
            .assert(has(SemanticsProperties.Disabled))
            .assert(hasNo(SemanticsActions.SetProgress))
            .assert(hasNo(SemanticsProperties.Focused))
        stars.tap(star = 4, part = 0.75f)
        assertEquals(emptyList(), changes)
    }

    @Test
    fun aParentThatKeepsItsValueIsAskedEachTime() = runComposeUiTest {
        val changes = mutableListOf<Float>()
        show { Rating("Review", value = 2f, onValueChange = { changes += it }) }
        val stars = onNodeWithContentDescription("Review")

        stars.tap(star = 3, part = 0.5f)
        stars.assert(hasRange(2f, 5f, 4))
        stars.tap(star = 3, part = 0.5f)
        assertEquals(listOf(4f, 4f), changes)
    }

    @Test
    fun aMaximumRaisedLaterIsWithinReach() = runComposeUiTest {
        var max by mutableStateOf(5)
        val changes = mutableListOf<Float>()
        show { Rating("Review", max = max, onValueChange = { changes += it }) }
        val stars = onNodeWithContentDescription("Review")
        stars.tap(star = 4, part = 0.5f)

        max = 10
        waitForIdle()
        stars.tap(star = 7, part = 0.5f, of = 10)
        stars.assert(hasStateDescription("8 / 10")).assert(hasRange(8f, 10f, 9))
        assertEquals(listOf(5f, 8f), changes)
    }
}
