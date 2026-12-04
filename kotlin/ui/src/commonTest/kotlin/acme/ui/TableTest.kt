package acme.ui

import kotlin.test.Test
import kotlin.test.assertEquals

class TableTest {
    @Test
    fun aPressAsksForTheRowsAscendingThenTheOtherWay() {
        val ascending = TableSort("name", SortDirection.Ascending)
        assertEquals(ascending, nextSort(null, "name"))
        assertEquals(TableSort("name", SortDirection.Descending), nextSort(ascending, "name"))
        assertEquals(ascending, nextSort(TableSort("name", SortDirection.Descending), "name"))
        assertEquals(TableSort("size", SortDirection.Ascending), nextSort(ascending, "size"))
    }
}
