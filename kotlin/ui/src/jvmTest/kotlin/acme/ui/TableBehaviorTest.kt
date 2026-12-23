package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toComposeImageBitmap
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/** How a [Table] lays out its columns, and what stays in view as it scrolls. */
@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class TableBehaviorTest {
    private val people = listOf(
        TableColumn("name", "Name", sortable = true, filterable = true),
        TableColumn("role", "Role"),
        TableColumn("city", "City"),
        TableColumn("team", "Team"),
        TableColumn("score", "Score", end = true),
    )

    private fun rows(count: Int) =
        List(count) { TableRow("$it", listOf("Person$it Lovelace", "Mathematician", "Buenos Aires", "Engineering", "$it")) }

    private fun ComposeUiTest.show(direction: LayoutDirection = LayoutDirection.Ltr, content: @Composable () -> Unit) {
        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                CompositionLocalProvider(LocalLayoutDirection provides direction, content = content)
            }
        }
    }

    /** Where a view is, whether or not it is scrolled out of what holds it. */
    private fun SemanticsNodeInteraction.place(): Rect =
        fetchSemanticsNode().let {
            Rect(it.positionInRoot.x, it.positionInRoot.y, it.positionInRoot.x + it.size.width, it.positionInRoot.y + it.size.height)
        }

    private fun ComposeUiTest.text(text: String): Rect = onNodeWithText(text, useUnmergedTree = true).place()

    /** The header "Name" is a button, whose text is cleared in favor of its name. */
    private fun ComposeUiTest.header(): Rect = onNodeWithContentDescription("Name").place()

    private fun ComposeUiTest.filter(): Rect = onNode(SemanticsMatcher.keyIsDefined(SemanticsActions.SetText)).place()

    private fun ComposeUiTest.scrollBy(x: Float = 0f, y: Float = 0f) {
        val axis = if (x != 0f) SemanticsProperties.HorizontalScrollAxisRange else SemanticsProperties.VerticalScrollAxisRange
        onNode(SemanticsMatcher.keyIsDefined(axis)).performSemanticsAction(SemanticsActions.ScrollBy) { it(x, y) }
        waitForIdle()
    }

    // behavior: Table.headerStaysInItsScroll
    @Test
    fun theHeaderAndItsFiltersStayOverTheRowsTheTableScrolls() {
        for (count in listOf(40, 400)) {
            for (sticky in listOf(true, false)) {
                runComposeUiTest {
                    show {
                        Table("People", people, rows(count), Modifier.width(900.dp).height(300.dp), stickyHeader = sticky, filterable = true)
                    }
                    val (header, filter, row) = Triple(header().top, filter().top, text("Person2 Lovelace").top)
                    scrollBy(y = 60f)
                    val by = if (sticky) 0f else 60f
                    assertEquals(row - 60f, text("Person2 Lovelace").top, 1f, "$count rows")
                    assertEquals(header - by, header().top, 1f, "$count rows, sticky $sticky")
                    assertEquals(filter - by, filter().top, 1f, "$count rows, sticky $sticky")
                    // The last row is reached, and is not cut off by the end of the table.
                    scrollBy(y = 100_000f)
                    assertTrue(text("Person${count - 1} Lovelace").bottom <= 300f)
                }
            }
        }
    }

    // behavior: Table.headerStaysInPage
    @Test
    fun theHeaderStaysInAPageTillTheTableEnds() {
        for (lazy in listOf(false, true)) {
            for (sticky in listOf(true, false)) {
                runComposeUiTest {
                    val pressed = mutableListOf<TableSort>()
                    show {
                        val table = @Composable {
                            Table(
                                "People", people, rows(60), Modifier.width(900.dp), onSortChange = { pressed += it },
                                stickyHeader = sticky, filterable = true, groupBy = "team",
                            )
                        }
                        if (lazy) {
                            LazyColumn(Modifier.height(400.dp)) {
                                item { Spacer(Modifier.height(100.dp)) }
                                item { table() }
                                item { Spacer(Modifier.height(2000.dp)) }
                            }
                        } else {
                            Column(Modifier.height(400.dp).verticalScroll(ScrollState(0))) {
                                Spacer(Modifier.height(100.dp))
                                table()
                                Spacer(Modifier.height(2000.dp))
                            }
                        }
                    }
                    val before = header().top
                    val foot = filter().bottom - before
                    // The table still starts under the top of the page: nothing sticks yet.
                    scrollBy(y = 50f)
                    assertEquals(before - 50f, header().top, 1f)
                    scrollBy(y = 450f)
                    if (!sticky) {
                        assertEquals(before - 500f, header().top, 1f, "lazy $lazy")
                        return@runComposeUiTest
                    }
                    assertEquals(0f, header().top, 1f, "lazy $lazy")
                    assertEquals(foot, filter().bottom, 1f)
                    // A press on it reaches it, and not the row that went under it.
                    onRoot().performMouseInput { click(header().center) }
                    assertEquals(listOf(TableSort("name", SortDirection.Ascending)), pressed)

                    // The end of the rows takes it along.
                    scrollBy(y = text("Person59 Lovelace").bottom - foot + 20f)
                    assertEquals(header().top + foot, text("Person59 Lovelace").bottom, 8f)
                    assertTrue(header().top < -10f)
                }
            }
        }
    }

    @Test
    fun theHeaderIsNeverAFrameBehindThePage() {
        val page = ScrollState(0)
        val scene = ImageComposeScene(600, 300, Density(1f)) {
            AcmeTheme(Mode.Light, Input.Touch) {
                Column(Modifier.verticalScroll(page)) {
                    Table("People", people, rows(60), stickyHeader = true)
                    Spacer(Modifier.height(1000.dp))
                }
            }
        }
        fun head(nanos: Long): IntArray {
            val pixels = IntArray(500 * 30)
            scene.render(nanos).toComposeImageBitmap().readPixels(pixels, startX = 20, startY = 8, width = 500, height = 30)
            return pixels
        }
        try {
            head(0)
            page.dispatchRawDelta(200f)
            head(16_000_000)
            page.dispatchRawDelta(333f)
            // The first frame after the scroll is the one the page settles on.
            assertContentEquals(head(32_000_000), head(48_000_000))
        } finally {
            scene.close()
        }
    }

    @Test
    fun theHeaderIsReadBeforeTheRowsWhereverItIs() = runComposeUiTest {
        show {
            Column(Modifier.height(400.dp).verticalScroll(ScrollState(300))) {
                Table("People", people, rows(60), Modifier.width(900.dp), stickyHeader = true)
            }
        }
        val texts = mutableListOf<String>()
        fun walk(node: SemanticsNode) {
            node.config.getOrNull(SemanticsProperties.ContentDescription)?.let { texts += it }
            node.config.getOrNull(SemanticsProperties.Text)?.let { list -> texts += list.map { it.text } }
            node.children.forEach(::walk)
        }
        walk(onRoot().fetchSemanticsNode())
        assertTrue(texts.indexOf("Name") in 0..texts.indexOf("Person10 Lovelace"), "$texts")
    }

    // behavior: Table.firstColumnStays
    @Test
    fun theFirstColumnStaysWhileTheOthersScroll() {
        for (direction in LayoutDirection.entries) {
            for (sticky in listOf(true, false)) {
                runComposeUiTest {
                    val pressed = mutableListOf<List<String>>()
                    show(direction) {
                        Table(
                            "People", people, rows(5), Modifier.width(360.dp), stickyFirstColumn = sticky,
                            selectable = true, selectedRows = listOf("1"), onSelectedRowsChange = { pressed += it },
                        )
                    }
                    fun box() = onNodeWithContentDescription("Select row Person3 Lovelace").place()
                    fun first() = listOf(header().left, text("Person3 Lovelace").left, box().left)
                    val (before, other) = first() to text("City").left
                    scrollBy(x = 40f)
                    val by = if (direction == LayoutDirection.Ltr) -40f else 40f
                    assertEquals(before.map { if (sticky) it else it + by }, first(), "$direction, sticky $sticky")
                    assertEquals(other + by, text("City").left, "$direction, sticky $sticky")
                    if (sticky) {
                        // The cells that went under it take no press meant for it.
                        onRoot().performMouseInput { click(box().center) }
                        assertEquals(listOf(listOf("1", "3")), pressed)
                    }
                }
            }
        }
    }

    // behavior: Table.wordsStayWhole
    @Test
    fun noWordBreaksWhateverTheWidth() {
        val columns = listOf(TableColumn("a", "Name", sortable = true), TableColumn("b", "Who"), TableColumn("c", "Size", end = true))
        val rows = listOf(
            // As many characters as "illicitly", and far wider.
            TableRow("1", listOf("Project brief.pdf", "Ada WWWWWWWWW", "2.4 MB")),
            TableRow("2", listOf("Mountain", "illicitly Lovelace", "860 KB")),
        )
        for (width in listOf(200, 260, 300, 340, 420, 700)) {
            runComposeUiTest {
                show { Table("Files", columns, rows, Modifier.width(width.dp)) }
                for (text in rows.flatMap { it.cells }) {
                    val layouts = mutableListOf<TextLayoutResult>()
                    onNodeWithText(text, useUnmergedTree = true)
                        .performSemanticsAction(SemanticsActions.GetTextLayoutResult) { it(layouts) }
                    val layout = layouts.single()
                    for (line in 0..layout.lineCount - 2) {
                        val end = layout.getLineEnd(line)
                        assertTrue(text[end - 1] == ' ' || text[end] == ' ', "$text at $width breaks at $end")
                    }
                    assertFalse(layout.hasVisualOverflow, "$text at $width")
                }
            }
        }
    }

    @Test
    fun columnsShareTheRoomAndGiveWhatALongWordNeeds() {
        val even = listOf(ColumnNeed(10f, 50), ColumnNeed(10f, 50), ColumnNeed(20f, 50))
        assertEquals(listOf(100, 100, 200), columnWidths(even, 400))
        // The second needs more than its share, and the others share what is left as before.
        assertEquals(
            listOf(50, 200, 100),
            columnWidths(listOf(ColumnNeed(10f, 40), ColumnNeed(10f, 200), ColumnNeed(20f, 50)), 350),
        )
        // They do not fit: as wide as they need, and the table scrolls.
        assertEquals(listOf(50, 50, 50), columnWidths(even, 120))
        assertEquals(100, columnWidths(List(3) { ColumnNeed(1f, 5) }, 100).sum())
    }
}
