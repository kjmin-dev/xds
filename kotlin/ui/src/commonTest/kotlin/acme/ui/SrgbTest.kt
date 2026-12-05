package acme.ui

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class SrgbTest {
    @Test
    fun opaqueSrgbVectors() {
        for (hex in
            listOf("#000000", "#FFFFFF", "#FF0000", "#00FF00", "#0000FF", "#808080", "#12ABEF")) {
            assertEquals(hex, PickerHsv.from(hex).hex())
        }
        assertEquals("#AABB00", normalizedHex(" #aB0 "))
        assertNull(normalizedHex("#1234"))
        assertNull(normalizedHex("#GG8800"))
        assertEquals("#FFFFFF", PickerHsv(Double.POSITIVE_INFINITY, Double.NaN, 2.0).hex())
        assertEquals("#0000FF", PickerHsv(-120.0, 1.0, 1.0).hex())
    }
}
