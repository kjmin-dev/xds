package acme.ui

import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class ControlValuesTest {
    @Test
    fun aSliderSnapsToTheNearestStepInsideItsRange() {
        assertEquals(40f, snapped(41.4f, 0f, 100f, 5f))
        assertEquals(45f, snapped(42.6f, 0f, 100f, 5f))
        assertEquals(100f, snapped(130f, 0f, 100f, 5f))
        assertEquals(0f, snapped(-3f, 0f, 100f, 5f))
        // Steps count from the minimum, not from zero.
        assertEquals(13f, snapped(14f, 3f, 23f, 5f))
    }

    @Test
    fun aSliderShowsAsManyDecimalsAsItsStep() {
        assertEquals("40", sliderValueText(40f, 1f))
        assertEquals("0.75", sliderValueText(0.75f, 0.05f))
        assertEquals("0.5", sliderValueText(0.5f, 0.1f))
        assertEquals("0.50", sliderValueText(0.5f, 0.25f))
        assertEquals("-1.5", sliderValueText(-1.5f, 0.5f))
    }

    @Test
    fun anAccordionOpensOneItemOrSeveral() {
        assertEquals(setOf("b"), toggled(setOf("a"), "b", multiple = false))
        assertEquals(setOf("a", "b"), toggled(setOf("a"), "b", multiple = true))
        assertEquals(emptySet(), toggled(setOf("a"), "a", multiple = false))
        assertEquals(setOf("b"), toggled(setOf("a", "b"), "a", multiple = true))
    }

    @Test
    fun aSliderRespondsToArrowPageHomeAndEndKeys() {
        assertEquals(55f, sliderKeyTarget(50f, 0f, 100f, 5f, SliderKey.Increase))
        assertEquals(45f, sliderKeyTarget(50f, 0f, 100f, 5f, SliderKey.Decrease))
        assertEquals(60f, sliderKeyTarget(50f, 0f, 100f, 5f, SliderKey.PageUp))
        assertEquals(40f, sliderKeyTarget(50f, 0f, 100f, 5f, SliderKey.PageDown))
        assertEquals(0f, sliderKeyTarget(50f, 0f, 100f, 5f, SliderKey.Home))
        assertEquals(100f, sliderKeyTarget(50f, 0f, 100f, 5f, SliderKey.End))
        // When step is not positive, arrows move by 1% and page keys by 10% of the range.
        assertEquals(51f, sliderKeyTarget(50f, 0f, 100f, 0f, SliderKey.Increase))
        assertEquals(49f, sliderKeyTarget(50f, 0f, 100f, -1f, SliderKey.Decrease))
        assertEquals(60f, sliderKeyTarget(50f, 0f, 100f, 0f, SliderKey.PageUp))
        assertEquals(40f, sliderKeyTarget(50f, 0f, 100f, 0f, SliderKey.PageDown))
        assertEquals(0f, sliderKeyTarget(50f, 0f, 100f, 0f, SliderKey.Home))
        assertEquals(100f, sliderKeyTarget(50f, 0f, 100f, 0f, SliderKey.End))
    }

    @Test
    fun focusNavigationWrapsAndSkipsDisabledItems() {
        assertEquals(1, moveIndex(0, 3, FocusStep.Next))
        assertEquals(0, moveIndex(2, 3, FocusStep.Next))
        assertEquals(2, moveIndex(0, 3, FocusStep.Previous))
        assertEquals(0, moveIndex(null, 3, FocusStep.Next))
        assertEquals(2, moveIndex(null, 3, FocusStep.Previous))
        assertEquals(0, moveIndex(2, 3, FocusStep.First))
        assertEquals(2, moveIndex(0, 3, FocusStep.Last))
        assertNull(moveIndex(0, 0, FocusStep.Next))

        val enabled = listOf(false, true, false, true, false)
        assertEquals(3, moveEnabledIndex(1, enabled, FocusStep.Next))
        assertEquals(1, moveEnabledIndex(3, enabled, FocusStep.Next))
        assertEquals(3, moveEnabledIndex(1, enabled, FocusStep.Previous))
        assertEquals(1, moveEnabledIndex(3, enabled, FocusStep.First))
        assertEquals(3, moveEnabledIndex(1, enabled, FocusStep.Last))
        assertNull(moveEnabledIndex(0, listOf(false, false), FocusStep.Next))

        assertEquals(3, initialFocusedIndex(enabled, listOf(false, false, false, true, false)))
        // A selected disabled item cannot take focus, so focus falls back to the first enabled item.
        assertEquals(1, initialFocusedIndex(enabled, listOf(true, false, false, false, false)))
        assertNull(initialFocusedIndex(listOf(false, false), listOf(true, false)))
    }

    @Test
    fun aBottomSheetDismissesOnDistanceOrDownwardFling() {
        assertTrue(shouldDismissSheet(dragged = 101f, height = 400, velocity = 0f, velocityThreshold = 1000f))
        assertFalse(shouldDismissSheet(dragged = 50f, height = 400, velocity = 200f, velocityThreshold = 1000f))
        assertTrue(shouldDismissSheet(dragged = 10f, height = 400, velocity = 1200f, velocityThreshold = 1000f))
        assertFalse(shouldDismissSheet(dragged = 10f, height = 400, velocity = -1500f, velocityThreshold = 1000f))
    }

    @Test
    fun aToastStaysAboveItsBottomMarginAndInsideTheWindow() {
        val pos = ToastPosition(margin = 64)
        assertEquals(
            IntOffset(x = 100, y = 686),
            pos.calculatePosition(IntRect.Zero, IntSize(400, 800), LayoutDirection.Ltr, IntSize(200, 50)),
        )
        // Clamps to top of window if margin plus toast exceeds window height (e.g. tall IME).
        val tallInset = ToastPosition(margin = 900)
        assertEquals(
            IntOffset(x = 100, y = 0),
            tallInset.calculatePosition(IntRect.Zero, IntSize(400, 800), LayoutDirection.Ltr, IntSize(200, 50)),
        )
    }
}
