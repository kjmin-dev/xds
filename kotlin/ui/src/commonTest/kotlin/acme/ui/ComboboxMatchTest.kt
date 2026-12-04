package acme.ui

import kotlin.test.Test
import kotlin.test.assertEquals

class ComboboxMatchTest {
    private val cities = listOf("Seoul", "São Paulo", "Busan", "Lisbon", "Osaka").map { SelectOption(it, it) }

    private fun labels(query: String) = matchOptions(cities, query).map { it.label }

    @Test
    fun textIsComparedWithoutCaseAccentsOrExtraSpaces() {
        assertEquals("sao paulo", foldText("  São   Paulo "))
    }

    @Test
    fun withNothingTypedEveryOptionIsOffered() {
        assertEquals(cities.map { it.label }, labels(""))
        assertEquals(cities.map { it.label }, labels("   "))
    }

    @Test
    fun theOptionsThatStartWithWhatWasTypedComeFirst() {
        assertEquals(listOf("São Paulo", "Busan", "Osaka"), labels("sa"))
        assertEquals(listOf("São Paulo"), labels("SAO p"))
    }

    @Test
    fun nothingMatchesWhatNoLabelHolds() {
        assertEquals(emptyList(), labels("tokyo"))
    }
}
