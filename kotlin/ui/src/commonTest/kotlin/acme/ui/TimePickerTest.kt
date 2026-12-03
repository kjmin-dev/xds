package acme.ui

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class TimePickerTest {
    @Test
    fun aTimeIsReadOnlyAsHoursAndMinutesOnA24HourClock() {
        assertEquals(570, parseTime("09:30"))
        assertEquals(1439, parseTime("23:59"))
        assertNull(parseTime("24:00"))
        assertNull(parseTime("9:30"))
        assertEquals("09:30", isoTime(570))
    }

    @Test
    fun theTimesRunFromMinToMaxAStepApart() {
        assertEquals(listOf(480, 525, 570), timeMinutes("08:00", "10:00", 45, null))
        assertEquals(48, timeMinutes(null, null, TIME_PICKER_DEFAULT_STEP, null).size)
        assertEquals(48, timeMinutes(null, null, 0, null).size)
    }

    @Test
    fun aChosenTimeOffTheStepsIsOfferedInItsPlace() {
        assertEquals(listOf(540, 550, 570, 600), timeMinutes("09:00", "10:00", 30, "09:10"))
    }
}
