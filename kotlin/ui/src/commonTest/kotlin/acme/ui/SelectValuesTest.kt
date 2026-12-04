package acme.ui

import kotlin.test.Test
import kotlin.test.assertEquals

class SelectValuesTest {
    private val days = listOf(
        SelectOption("mon", "Monday"),
        SelectOption("tue", "Tuesday"),
        SelectOption("wed", "Wednesday"),
    )

    @Test
    fun choosingAnOptionAddsItInTheOptionsOrder() {
        assertEquals(listOf("mon", "tue", "wed"), toggledValues(days, setOf("wed", "mon"), "tue").toList())
    }

    @Test
    fun choosingAChosenOptionTakesItAway() {
        assertEquals(listOf("wed"), toggledValues(days, setOf("mon", "wed"), "mon").toList())
        assertEquals(emptyList(), toggledValues(days, setOf("mon"), "mon").toList())
    }
}
