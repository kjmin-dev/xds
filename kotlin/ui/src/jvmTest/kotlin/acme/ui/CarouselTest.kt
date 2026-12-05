package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotDisplayed
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.test.swipeRight
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertEquals

@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class CarouselTest {
    private fun slides(count: Int) = List(count) { i ->
        CarouselItem("slide-$i", "Slide $i") { Box(Modifier.fillMaxWidth().height(120.dp).testTag("slide-$i")) }
    }

    /** The one slide in view is [index], and so is the marked indicator. */
    private fun ComposeUiTest.assertShows(index: Int, of: Int) {
        waitForIdle()
        onNodeWithTag("slide-$index").assertIsDisplayed()
        for (other in 0 until of) {
            // A neighbor may stay laid out beside the one in view, where it is not seen.
            if (other != index && onAllNodesWithTag("slide-$other").fetchSemanticsNodes().isNotEmpty()) {
                onNodeWithTag("slide-$other").assertIsNotDisplayed()
            }
        }
        onNode(hasContentDescription("Slide $index") and SemanticsMatcher.keyIsDefined(SemanticsProperties.Selected))
            .assertIsSelected()
    }

    private fun ComposeUiTest.show(
        items: () -> List<CarouselItem>,
        index: () -> Int? = { null },
        loop: () -> Boolean = { false },
        reduced: Boolean = false,
        onIndexChange: (Int) -> Unit,
    ) {
        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                CompositionLocalProvider(LocalReducedMotion provides reduced) {
                    Carousel(
                        "Reports",
                        items(),
                        Modifier.width(300.dp),
                        index = index(),
                        loop = loop(),
                        onIndexChange = onIndexChange,
                    )
                }
            }
        }
    }

    @Test
    fun slidesThatArriveLaterStartALoopOnTheFirstOneWithoutAReport() = runComposeUiTest {
        var items by mutableStateOf(emptyList<CarouselItem>())
        val changes = mutableListOf<Int>()
        show({ items }, loop = { true }) { changes += it }
        waitForIdle()

        items = slides(3)
        assertShows(0, of = 3)
        assertEquals(emptyList(), changes)
    }

    @Test
    fun aLoneSlideJoinedByOthersStaysTheOneShownWithoutAReport() = runComposeUiTest {
        var items by mutableStateOf(slides(1))
        val changes = mutableListOf<Int>()
        show({ items }, loop = { true }) { changes += it }
        assertShows(0, of = 1)

        items = slides(4)
        assertShows(0, of = 4)
        assertEquals(emptyList(), changes)
    }

    @Test
    fun turningTheLoopOnAndOffKeepsTheSlideWithoutAReport() = runComposeUiTest {
        var loop by mutableStateOf(false)
        val changes = mutableListOf<Int>()
        show({ slides(3) }, loop = { loop }) { changes += it }
        onNodeWithContentDescription("Next slide").performClick()
        assertShows(1, of = 3)
        onNodeWithContentDescription("Next slide").performClick()
        assertShows(2, of = 3)
        assertEquals(listOf(1, 2), changes)

        loop = true
        assertShows(2, of = 3)
        loop = false
        assertShows(2, of = 3)
        assertEquals(listOf(1, 2), changes)
    }

    @Test
    fun aSlideAddedAndSelectedByTheParentIsShownWithoutAReport() = runComposeUiTest {
        var items by mutableStateOf(slides(3))
        var index by mutableStateOf(0)
        val changes = mutableListOf<Int>()
        show({ items }, index = { index }) {
            changes += it
            index = it
        }
        assertShows(0, of = 3)

        Snapshot.withMutableSnapshot {
            items = slides(4)
            index = 3
        }
        assertShows(3, of = 4)
        assertEquals(emptyList(), changes)
        assertEquals(3, index)
    }

    @Test
    fun aSwipeReportsItsSlideOnce() = runComposeUiTest {
        val changes = mutableListOf<Int>()
        show({ slides(3) }) { changes += it }

        onNodeWithTag("slide-0").performTouchInput { swipeLeft() }
        assertShows(1, of = 3)
        assertEquals(listOf(1), changes)

        onNodeWithTag("slide-1").performTouchInput { swipeRight() }
        assertShows(0, of = 3)
        assertEquals(listOf(1, 0), changes)

        // There is nothing before the first slide of a carousel that does not loop.
        onNodeWithTag("slide-0").performTouchInput { swipeRight() }
        assertShows(0, of = 3)
        assertEquals(listOf(1, 0), changes)
    }

    @Test
    fun aLoopWrapsAroundBothEndsAndReportsEachSlideOnce() = runComposeUiTest {
        val changes = mutableListOf<Int>()
        show({ slides(3) }, loop = { true }) { changes += it }

        onNodeWithTag("slide-0").performTouchInput { swipeRight() }
        assertShows(2, of = 3)
        assertEquals(listOf(2), changes)

        onNodeWithTag("slide-2").performTouchInput { swipeLeft() }
        assertShows(0, of = 3)
        assertEquals(listOf(2, 0), changes)

        // The pager is back on the real pages: it wraps again, and the buttons do as well.
        onNodeWithTag("slide-0").performTouchInput { swipeRight() }
        assertShows(2, of = 3)
        onNodeWithContentDescription("Next slide").performClick()
        assertShows(0, of = 3)
        onNodeWithContentDescription("Previous slide").performClick()
        assertShows(2, of = 3)
        assertEquals(listOf(2, 0, 2, 0, 2), changes)
    }

    @Test
    fun aParentThatKeepsItsIndexGetsEachRequestOnceAndItsSlideBack() = runComposeUiTest {
        val changes = mutableListOf<Int>()
        show({ slides(3) }, index = { 0 }) { changes += it }

        onNodeWithTag("slide-0").performTouchInput { swipeLeft() }
        assertShows(0, of = 3)
        assertEquals(listOf(1), changes)

        onNodeWithTag("slide-0").performTouchInput { swipeLeft() }
        assertShows(0, of = 3)
        assertEquals(listOf(1, 1), changes)

        onNodeWithContentDescription("Next slide").performClick()
        assertShows(0, of = 3)
        assertEquals(listOf(1, 1, 1), changes)
    }

    @Test
    fun aSecondPressBeforeTheFirstSlideArrivesReportsBothInOrder() = runComposeUiTest {
        val changes = mutableListOf<Int>()
        show({ slides(4) }) { changes += it }
        waitForIdle()

        mainClock.autoAdvance = false
        onNodeWithContentDescription("Next slide").performClick()
        mainClock.advanceTimeBy(64)
        // Still on its way: both slides are in view.
        onNodeWithTag("slide-0").assertIsDisplayed()
        onNodeWithTag("slide-1").assertIsDisplayed()
        onNodeWithContentDescription("Next slide").performClick()
        mainClock.advanceTimeBy(64)
        mainClock.autoAdvance = true

        assertShows(2, of = 4)
        assertEquals(listOf(1, 2), changes)
    }

    @Test
    fun lessMotionPutsTheNextSlideInPlaceAtOnce() = runComposeUiTest {
        val changes = mutableListOf<Int>()
        show({ slides(3) }, reduced = true) { changes += it }
        waitForIdle()

        mainClock.autoAdvance = false
        onNodeWithContentDescription("Next slide").performClick()
        mainClock.advanceTimeBy(64)
        onNodeWithTag("slide-1").assertIsDisplayed()
        onAllNodesWithTag("slide-0").assertCountEquals(0)
        mainClock.autoAdvance = true

        assertShows(1, of = 3)
        assertEquals(listOf(1), changes)
    }
}
