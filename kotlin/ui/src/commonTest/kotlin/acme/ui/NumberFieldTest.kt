package acme.ui

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class NumberFieldTest {
    @Test
    fun localizedInputAndIncompleteEdits() {
        assertEquals(1.5, parseFieldNumber("1,5", "de-DE"))
        assertEquals(-1.5, parseFieldNumber("-1.5", "en-US"))
        assertNull(parseFieldNumber("-", "en-US"))
        assertNull(parseFieldNumber("12abc", "en-US"))
        assertEquals("1,5", formatFieldNumber(1.5, "de-DE"))
    }

    @Test
    fun steppingIsBoundedAndDecimal() {
        assertEquals(0.3, stepFieldNumber(0.1, 1, 0.2, null, null))
        assertEquals(1.0, stepFieldNumber(null, 1, 0.1, 1.0, 3.0))
        assertEquals(3.0, stepFieldNumber(3.0, 1, 0.1, 0.0, 3.0))
    }
}
