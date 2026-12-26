package acme.ui

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class NumberFieldTest {
    @Test
    fun localizedInputAndIncompleteEdits() {
        assertEquals(1.5, parseFieldNumber("1,5", "de-DE"))
        assertEquals(-1.5, parseFieldNumber("-1.5", "en-US"))
        assertNull(parseFieldNumber("-", "en-US"))
        assertNull(parseFieldNumber("12abc", "en-US"))
        assertEquals("1,5", formatFieldNumber(1.5, "de-DE"))
    }

    // behavior: NumberField.readsSeparators
    @Test
    fun localeMinusSpaceGroupingAndMisplacedSeparators() {
        // sv-SE uses U+2212 minus and non-breaking space grouping.
        assertEquals(-1234.5, parseFieldNumber("\u22121\u00A0234,5", "sv-SE"))
        assertEquals(-1234.5, parseFieldNumber("-1 234,5", "sv-SE"))
        // fr-FR uses narrow no-break space grouping; regular ASCII spaces should also work.
        assertEquals(1234.5, parseFieldNumber("1 234,5", "fr-FR"))
        assertEquals(1234.5, parseFieldNumber("1\u202F234,5", "fr-FR"))
        // de-DE uses '.' for grouping and ',' for decimal; misplaced '.' must be rejected.
        assertNull(parseFieldNumber("1.5", "de-DE"))
        assertNull(parseFieldNumber("1,2.3", "de-DE"))
        assertEquals(1000.5, parseFieldNumber("1.000,5", "de-DE"))
        assertNull(parseFieldNumber("1,5", "en-US"))
        assertEquals(1500.0, parseFieldNumber("1,500", "en-US"))
        // Directional marks and Unicode decimal digits (e.g. Arabic-Indic).
        assertEquals(123.5, parseFieldNumber("\u200E١٢٣.٥\u200F", "en-US"))
        // Negative zero normalizes to positive zero.
        val zero = parseFieldNumber("-0", "en-US")
        assertEquals(0.0, zero)
        assertEquals(0.0.toBits(), zero!!.toBits())
    }

    @Test
    fun steppingIsBoundedAndDecimal() {
        assertEquals(0.3, stepFieldNumber(0.1, 1, 0.2, null, null))
        assertEquals(1.0, stepFieldNumber(null, 1, 0.1, 1.0, 3.0))
        assertEquals(3.0, stepFieldNumber(3.0, 1, 0.1, 0.0, 3.0))
    }

    @Test
    fun steppingGuardsAgainstOverflow() {
        val high = stepFieldNumber(Double.MAX_VALUE, 1, Double.MAX_VALUE, null, null)
        assertTrue(high.isFinite())
        assertEquals(Double.MAX_VALUE, high)

        val low = stepFieldNumber(-Double.MAX_VALUE, -1, Double.MAX_VALUE, null, null)
        assertTrue(low.isFinite())
        assertEquals(-Double.MAX_VALUE, low)
    }
}
