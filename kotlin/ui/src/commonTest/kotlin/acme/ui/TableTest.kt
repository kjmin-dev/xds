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

    private val planets = listOf(TableColumn("name", "Name"), TableColumn("kind", "Kind"), TableColumn("moons", "Moons"))

    @Test
    fun theColumnsAreInTheOrderGivenThoseItDoesNotNameAfterTheRest() {
        fun keys(order: List<String> = emptyList(), hidden: List<String> = emptyList()) =
            visibleTableColumns(planets, hidden, order).map { "${it.value.key} ${it.index}" }
        assertEquals(listOf("name 0", "kind 1", "moons 2"), keys())
        assertEquals(listOf("moons 2", "name 0", "kind 1"), keys(listOf("moons")))
        assertEquals(listOf("moons 2", "kind 1", "name 0"), keys(listOf("moons", "gone", "kind")))
        assertEquals(listOf("moons 2", "name 0"), keys(listOf("moons", "kind", "name"), hidden = listOf("kind")))
    }

    @Test
    fun aColumnMovesAmongTheVisibleOnesAndAHiddenOneKeepsItsPlace() {
        fun moved(hidden: List<String>, order: List<String>, from: Int, to: Int) =
            moveTableColumn(planets, hidden, order, from, to)
        assertEquals(listOf("kind", "moons", "name"), moved(emptyList(), emptyList(), 0, 2))
        assertEquals(listOf("name", "moons", "kind"), moved(emptyList(), listOf("moons"), 0, 1))
        assertEquals(listOf("moons", "kind", "name"), moved(listOf("kind"), emptyList(), 0, 1))
        assertEquals(listOf("name", "kind", "moons"), moved(emptyList(), emptyList(), 1, 1))
    }

    @Test
    fun aColumnIsLetGoAfterThoseWhoseMiddleTheFingerIsPast() {
        val headers = headerSpans(listOf(100, 40, 200), leading = 0, scrolled = 0, pinned = false)
        fun from(index: Int, vararg at: Int) = at.map { tableDropPlace(headers, index, it.toFloat()) }
        assertEquals(listOf(0, 0, 1, 1, 2, 2), from(0, 10, 119, 121, 239, 241, 999))
        assertEquals(listOf(0, 0, 1, 1, 2), from(2, -5, 49, 51, 119, 300))
    }

    @Test
    fun theHeadersGoWithTheScrollButForAFirstColumnThatStays() {
        fun starts(scrolled: Int, pinned: Boolean) =
            headerSpans(listOf(100, 40, 200), leading = 32, scrolled, pinned).map { it.start }
        assertEquals(listOf(32, 132, 172), starts(0, false))
        assertEquals(listOf(-18, 82, 122), starts(50, false))
        assertEquals(listOf(32, 82, 122), starts(50, true))
    }
}
