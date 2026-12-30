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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toComposeImageBitmap
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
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
                        Table("People", people, rows(count), Modifier.width(900.dp).height(300.dp), stickyHeader = sticky)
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
                                stickyHeader = sticky, groupBy = "team",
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

    // behavior: Table.paginates
    @Test
    fun aPagePastTheLastShowsTheLast() {
        runComposeUiTest {
            show { Table("People", people, rows(5), Modifier.width(900.dp), page = 9, pageSize = 2) }
            onNodeWithText("Person4 Lovelace").assertExists()
        }
        runComposeUiTest {
            // On its own third page, a filter leaves it one.
            var filters by mutableStateOf(emptyList<TableFilter>())
            show { Table("People", people, rows(5), Modifier.width(900.dp), pageSize = 2, filters = filters) }
            onNodeWithContentDescription("3", substring = true).performClick()
            onNodeWithText("Person4 Lovelace").assertExists()
            filters = listOf(TableFilter("name", "Person1"))
            onNodeWithText("Person1 Lovelace").assertExists()
        }
    }

    // behavior: Table.filtersWithoutAccents
    @Test
    fun aFilterFindsACellWithoutItsAccents() = runComposeUiTest {
        var typed by mutableStateOf("jose")
        val people = listOf(TableRow("1", listOf("José")), TableRow("2", listOf("Müller")))
        show {
            Table(
                "People", listOf(TableColumn("name", "Name")), people, Modifier.width(900.dp),
                filters = listOf(TableFilter("name", typed)),
            )
        }
        for ((wanted, found) in listOf("jose" to "José", "MULLER" to "Müller", " müller " to "Müller")) {
            typed = wanted
            onNodeWithText(found).assertExists()
            onAllNodesWithText(if (found == "José") "Müller" else "José").assertCountEquals(0)
        }
    }

    // behavior: Table.columnsDecide
    @Test
    fun whatAColumnSaysOfItselfWinsOverTheTable() {
        val columns = listOf(
            TableColumn("silent", "Silent"),
            TableColumn("yes", "Yes", filterable = true, editable = true, hideable = true),
            TableColumn("no", "No", filterable = false, editable = false, hideable = false),
        )
        for (on in listOf(false, true)) {
            runComposeUiTest {
                show {
                    Table(
                        "Rows", columns, listOf(TableRow("1", listOf("a", "b", "c"))), Modifier.width(900.dp),
                        filterable = on, editable = on, columnToggle = true,
                    )
                }
                for ((column, cell, says) in listOf(Triple("Silent", "a", on), Triple("Yes", "b", true), Triple("No", "c", false))) {
                    val count = if (says) 1 else 0
                    onAllNodesWithContentDescription("Filter column: $column").assertCountEquals(count)
                    onAllNodesWithContentDescription("$cell, Edit cell: $column").assertCountEquals(count)
                }
                onNodeWithText("Columns").performClick()
                val boxes = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.ToggleableState))
                boxes.assertCountEquals(2)
                boxes[0].assert(hasAnyName("Silent"))
                boxes[1].assert(hasAnyName("Yes"))
            }
        }
    }

    private fun hasAnyName(name: String) = hasText(name) or hasContentDescription(name) or hasAnyDescendant(hasText(name))

    /** A table in which the first cell is open, with "Lovelace" typed in it. */
    private inner class Editing(private val test: ComposeUiTest) {
        val keyboard = InputMethod()
        val edits = mutableListOf<TableCellEdit>()
        val typed = TableCellEdit("1", "name", "Lovelace")

        init {
            val columns = listOf(TableColumn("name", "Name"), TableColumn("team", "Team"))
            val rows = listOf(
                TableRow("1", listOf("Ada", "Core")),
                TableRow("2", listOf("Grace", "Platform")),
                TableRow("3", listOf("Alan", "Design")),
            )
            test.show {
                keyboard.Host {
                    Column {
                        Table("People", columns, rows, Modifier.width(900.dp), pageSize = 2, editable = true, onCellEdit = { edits += it })
                        SearchField("Elsewhere", "", {})
                    }
                }
            }
            open("Ada")
            test.field().assertIsFocused().performTextReplacement("Lovelace")
        }

        private fun open(cell: String) = test.onNodeWithText(cell, useUnmergedTree = true).performClick()
    }

    private fun ComposeUiTest.field() = onNodeWithContentDescription("Edit cell: Name")

    // behavior: Table.editsCells
    @Test
    fun anEditedCellIsHandedOverOnceOnEnterAndAsTheFocusLeavesIt() {
        val ways = listOf<ComposeUiTest.() -> Unit>(
            { field().performKeyInput { pressKey(Key.Enter) } },
            { field().performImeAction() },
            { onNodeWithContentDescription("Elsewhere").performClick() },
            { onNodeWithContentDescription("Confirm").performClick() },
            { onNodeWithContentDescription("Confirm").performMouseInput { click() } },
            // The page it is on goes away.
            { onNodeWithContentDescription("2", substring = true).performClick() },
        )
        for ((index, leave) in ways.withIndex()) {
            runComposeUiTest {
                val editing = Editing(this)
                leave()
                waitForIdle()
                assertEquals(listOf(editing.typed), editing.edits, "$index")
                field().assertDoesNotExist()
            }
        }
    }

    // behavior: Table.editsCells
    @Test
    fun anEditedCellStaysAsItWasOnEscapeAndCancel() {
        val ways = listOf<ComposeUiTest.() -> Unit>(
            { field().performKeyInput { pressKey(Key.Escape) } },
            { onNodeWithContentDescription("Cancel").performClick() },
            { onNodeWithContentDescription("Cancel").performMouseInput { click() } },
        )
        for ((index, leave) in ways.withIndex()) {
            runComposeUiTest {
                val editing = Editing(this)
                leave()
                waitForIdle()
                assertEquals(emptyList(), editing.edits, "$index")
                field().assertDoesNotExist()
                onNodeWithText("Ada", useUnmergedTree = true).assertExists()
            }
        }
    }

    // behavior: Table.editsCells
    @Test
    fun anEditedCellIsHandedOverBeforeAnotherOpens() {
        // A touch leaves the focus where it is, and a mouse takes it as it goes down.
        for (mouse in listOf(false, true)) {
            runComposeUiTest {
                val editing = Editing(this)
                val other = onNodeWithText("Platform", useUnmergedTree = true)
                if (mouse) other.performMouseInput { click() } else other.performClick()
                waitForIdle()
                assertEquals(listOf(editing.typed), editing.edits, "mouse $mouse")
                val next = onNodeWithContentDescription("Edit cell: Team")
                next.assertIsFocused().performKeyInput { pressKey(Key.Enter) }
                waitForIdle()
                assertEquals(listOf(editing.typed, TableCellEdit("2", "team", "Platform")), editing.edits, "mouse $mouse")
            }
        }
    }

    // behavior: Table.editsCells
    @Test
    fun theEnterThatEndsACompositionIsTheInputMethods() = runComposeUiTest {
        val editing = Editing(this)
        runOnIdle { editing.keyboard.compose("한") }
        field().performKeyInput {
            pressKey(Key.Enter)
            pressKey(Key.Escape)
        }
        waitForIdle()
        assertEquals(emptyList(), editing.edits)
        field().assertExists()
        runOnIdle { editing.keyboard.finish() }
        field().performKeyInput { pressKey(Key.Enter) }
        waitForIdle()
        assertEquals("Lovelace한", editing.edits.single().value)
    }

    @Test
    fun aGroupOfNothingAndOneNamedByADashAreTwoInALongTable() = runComposeUiTest {
        val rows = List(120) { TableRow("$it", listOf("Person$it", if (it < 3) "" else "—")) }
        show {
            Table(
                "People", listOf(TableColumn("name", "Name"), TableColumn("team", "Team")), rows,
                Modifier.width(900.dp).height(300.dp), groupBy = "team",
            )
        }
        onNodeWithText("— (3)").assertExists()
        onNodeWithText("— (117)").assertExists()
    }

    private val services = listOf(
        TableRow("api", listOf("Gateway", "Running", ""), details = "Two regions."),
        TableRow("mail", listOf("Mail", "Stopped", "")),
    )
    private val drawn = listOf(
        TableColumn("name", "Service"),
        TableColumn("state", "State", filterable = true, custom = true),
        TableColumn("action", "Action", custom = true, minWidth = 160.dp),
    )

    // behavior: Table.drawsCustomCells
    @Test
    fun theAppDrawsTheCellsOfACustomColumn() = runComposeUiTest {
        show {
            Table(
                "Services", drawn, services, Modifier.width(900.dp), editable = true,
                renderCell = { Badge(if (it.column == "state") "${it.rowId} is ${it.value}" else "Stop ${it.rowId}") },
            )
        }
        onNodeWithText("api is Running").assertExists()
        onNodeWithText("Stop mail").assertExists()
        // Only the column of text is the table's to edit.
        onAllNodes(hasContentDescription("Edit cell", substring = true)).assertCountEquals(2)
        onNode(SemanticsMatcher.keyIsDefined(SemanticsActions.SetText)).performTextReplacement("runn")
        waitForIdle()
        onNodeWithText("mail is Stopped").assertDoesNotExist()
        onNodeWithText("api is Running").assertExists()
    }

    @Test
    fun aColumnIsNoNarrowerThanItSays() = runComposeUiTest {
        show {
            Table(
                "Services", drawn, services, Modifier.width(300.dp),
                renderCell = { Spacer(Modifier.height(10.dp).width(136.dp).semantics { contentDescription = "${it.column} of ${it.rowId}" }) },
            )
        }
        // 160 less the padding of the cell, though the table has less room than its columns ask for.
        assertEquals(136f, onNodeWithContentDescription("action of api").place().width, 1f)
        assertTrue(onNodeWithContentDescription("state of api").place().width < 136f)
    }

    // behavior: Table.pressesRows
    @Test
    fun aRowIsPressedAnywhereButOnWhatItsCellsHold() = runComposeUiTest {
        val pressed = mutableListOf<String>()
        val stopped = mutableListOf<String>()
        val selected = mutableListOf<List<String>>()
        show {
            Table(
                "Services", drawn, services, Modifier.width(900.dp), selectable = true, expandable = true,
                onSelectedRowsChange = { selected += it },
                renderCell = {
                    if (it.column == "state") Badge(it.value) else Button("Stop ${it.rowId}", { stopped += it.rowId })
                },
                onRowPress = { pressed += it },
            )
        }
        onNodeWithText("Running", useUnmergedTree = true).performClick()
        assertEquals(listOf("api"), pressed)
        onNodeWithText("Stop api").performClick()
        onNodeWithContentDescription("Select row Gateway").performClick()
        onNodeWithContentDescription("Expand row").performClick()
        onNodeWithText("Two regions.").performClick()
        assertEquals(listOf("api"), stopped)
        assertEquals(listOf(listOf("api")), selected)
        assertEquals(listOf("api"), pressed)
        // The row is one button to a screen reader and to the keyboard, with what it holds beside it.
        onNode(hasText("Mail") and SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button))
            .performSemanticsAction(SemanticsActions.OnClick)
        assertEquals(listOf("api", "mail"), pressed)
    }

    @Test
    fun aRowWhoseEveryCellIsEditedIsNoButton() = runComposeUiTest {
        show {
            Table(
                "Services", listOf(TableColumn("name", "Service")), services, Modifier.width(900.dp),
                editable = true, onRowPress = { error("nowhere to press $it") },
            )
        }
        onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.OnClick)).assertCountEquals(2)
        onAllNodes(hasContentDescription("Edit cell", substring = true)).assertCountEquals(2)
    }

    private val planets = listOf(
        TableColumn("name", "Name", sortable = true),
        TableColumn("kind", "Kind"),
        TableColumn("moons", "Moons", end = true),
        TableColumn("year", "Year", end = true),
    )
    private val jupiter = listOf(TableRow("jupiter", listOf("Jupiter", "Gas", "95", "12")))

    private fun ComposeUiTest.grip(column: String) = onNodeWithContentDescription("Move column: $column", substring = true)

    /** The columns by the places of their grips, from the edge the line starts at. */
    private fun ComposeUiTest.order(direction: LayoutDirection = LayoutDirection.Ltr): List<String> =
        onAllNodes(hasContentDescription("Move column: ", substring = true)).fetchSemanticsNodes()
            .sortedBy { if (direction == LayoutDirection.Ltr) it.positionInRoot.x else -it.positionInRoot.x }
            .map { it.config[SemanticsProperties.ContentDescription].first().removePrefix("Move column: ") }

    /** The texts of the one row, in the order they are shown. */
    private fun ComposeUiTest.cells(direction: LayoutDirection = LayoutDirection.Ltr): List<String> =
        jupiter[0].cells.sortedBy { cell -> text(cell).left.let { if (direction == LayoutDirection.Ltr) it else -it } }

    // behavior: Table.movesColumns
    @Test
    fun aColumnIsDraggedByItsGripToAPlaceAmongTheOthers() {
        for (direction in LayoutDirection.entries) runComposeUiTest {
            val orders = mutableListOf<List<String>>()
            val ltr = direction == LayoutDirection.Ltr
            show(direction) {
                Table(
                    "Planets", planets, jupiter, Modifier.width(800.dp), reorderableColumns = true,
                    onColumnOrderChange = { orders += it }, onSortChange = { error("a grip sorts nothing: $it") },
                )
            }
            assertEquals(listOf("Name", "Kind", "Moons", "Year"), order(direction))
            fun drag(column: String, over: String, share: Float) {
                val from = grip(column).place()
                val (start, end) = grip(over).place().let { if (ltr) it.left to header(over, direction) else it.right to header(over, direction) }
                grip(column).performTouchInput {
                    down(center)
                    // A finger that strays up and down still moves the column.
                    moveBy(Offset(0f, 30f))
                    moveTo(Offset(start + (end - start) * share - from.left, 60f))
                }
            }
            drag("Name", over = "Moons", share = 0.8f)
            assertEquals(emptyList(), orders)
            grip("Name").performTouchInput { up() }
            waitForIdle()
            // Once, however many columns it went past.
            assertEquals(listOf(listOf("kind", "moons", "name", "year")), orders)
            assertEquals(listOf("Kind", "Moons", "Name", "Year"), order(direction))
            // The cells go with their column.
            assertEquals(listOf("Gas", "95", "Jupiter", "12"), cells(direction))
            drag("Year", over = "Kind", share = 0.2f)
            grip("Year").performTouchInput { up() }
            waitForIdle()
            assertEquals(listOf("year", "kind", "moons", "name"), orders.last())
        }
    }

    /** Where the header of a column ends: at the grip of the next one, or with the table. */
    private fun ComposeUiTest.header(column: String, direction: LayoutDirection): Float {
        val next = order(direction).let { it.getOrNull(it.indexOf(column) + 1) }
        val ltr = direction == LayoutDirection.Ltr
        // With so many columns each takes the room its texts leave, and a grip is at its start.
        return if (next == null) (if (ltr) 800f else 0f) else grip(next).place().let { if (ltr) it.left else it.right }
    }

    // behavior: Table.movesColumns
    @Test
    fun aDragThatIsGivenUpMovesNothingAndOneThatEndsWhereItBegan() = runComposeUiTest {
        show {
            Table(
                "Planets", planets, jupiter, Modifier.width(800.dp), reorderableColumns = true,
                onColumnOrderChange = { error("nothing was moved to $it") },
            )
        }
        // To the end of the table, which has nothing to scroll there.
        fun lift() = grip("Kind").run {
            val from = place().left
            performTouchInput {
                down(center)
                moveTo(Offset(790f - from, 10f))
            }
        }
        lift()
        waitForIdle()
        onRoot().performKeyInput { pressKey(Key.Escape) }
        grip("Kind").performTouchInput { up() }
        lift()
        grip("Kind").performTouchInput { cancel() }
        lift()
        waitForIdle()
        grip("Kind").performTouchInput {
            moveTo(center)
            up()
        }
        waitForIdle()
        assertEquals(listOf("Name", "Kind", "Moons", "Year"), order())
    }

    // behavior: Table.movesColumns
    @Test
    fun aDragNearTheEdgeOfATableThatScrollsSidewaysTakesItAlong() {
        for (sticky in listOf(false, true)) runComposeUiTest {
            val orders = mutableListOf<List<String>>()
            val wide = planets.map { TableColumn(it.key, it.label, minWidth = 150.dp) }
            show {
                Table(
                    "Planets", wide, jupiter, Modifier.width(400.dp), stickyFirstColumn = sticky, reorderableColumns = true,
                    onColumnOrderChange = { orders += it },
                )
            }
            val year = grip("Year").place().left
            grip("Kind").performTouchInput {
                down(center)
                // Past the slop, still far from the edge: neither the drag nor the table scrolls.
                moveBy(Offset(60f, 0f))
            }
            waitForIdle()
            assertEquals(year, grip("Year").place().left)
            val from = grip("Kind").place().left
            grip("Kind").performTouchInput { moveTo(Offset(396f - from, 10f)) }
            waitForIdle()
            // To its end, where the last column ends with the table.
            assertEquals(year - 200f, grip("Year").place().left, 1f)
            val now = grip("Kind").place().left
            grip("Kind").performTouchInput {
                moveTo(Offset(396f - now, 10f))
                up()
            }
            waitForIdle()
            assertEquals(listOf(listOf("name", "moons", "year", "kind")), orders, "sticky $sticky")
        }
    }

    // behavior: Table.movesColumns
    @Test
    fun theArrowKeysMoveAColumnAndTheFocusStaysOnItsGrip() {
        for (sticky in listOf(false, true)) for (direction in LayoutDirection.entries) runComposeUiTest {
            var given by mutableStateOf(listOf("moons", "name"))
            val orders = mutableListOf<List<String>>()
            show(direction) {
                Table(
                    "Planets", planets, jupiter, Modifier.width(if (sticky) 200.dp else 800.dp), stickyFirstColumn = sticky,
                    reorderableColumns = true, columnOrder = given, onColumnOrderChange = { orders += it; given = it },
                )
            }
            // The columns that the order does not name come after those it does.
            assertEquals(listOf("Moons", "Name", "Kind", "Year"), order(direction))
            val (forward, back) =
                if (direction == LayoutDirection.Ltr) Key.DirectionRight to Key.DirectionLeft else Key.DirectionLeft to Key.DirectionRight
            grip("Moons").performSemanticsAction(SemanticsActions.RequestFocus)
            fun press(key: Key, vararg order: String) {
                grip("Moons").performKeyInput { pressKey(key) }
                waitForIdle()
                assertEquals(order.toList(), orders.last())
                grip("Moons").assertIsFocused()
            }
            press(forward, "name", "moons", "kind", "year")
            press(Key.MoveEnd, "name", "kind", "year", "moons")
            // There is nowhere to go from the end.
            press(forward, "name", "kind", "year", "moons")
            assertEquals(2, orders.size)
            press(back, "name", "kind", "moons", "year")
            press(Key.MoveHome, "moons", "name", "kind", "year")
        }
    }

    // behavior: Table.movesColumns
    @Test
    fun aScreenReaderHasAGripAsASliderFromTheFirstPlaceToTheLast() = runComposeUiTest {
        val orders = mutableListOf<List<String>>()
        show {
            Table(
                "Planets", planets, jupiter, Modifier.width(800.dp), hiddenColumns = listOf("kind", "year"),
                reorderableColumns = true, onColumnOrderChange = { orders += it },
            )
        }
        fun place() = grip("Name").fetchSemanticsNode().config.let {
            it[SemanticsProperties.ProgressBarRangeInfo] to it[SemanticsProperties.StateDescription]
        }
        assertEquals(ProgressBarRangeInfo(1f, 1f..2f, 0) to "1 / 2", place())
        // Android asks for a twentieth of a range of one step.
        fun adjust(by: Float) {
            val now = place().first.current
            grip("Name").performSemanticsAction(SemanticsActions.SetProgress) { it(now + by) }
            waitForIdle()
        }
        adjust(-0.05f)
        assertEquals(emptyList(), orders)
        adjust(0.05f)
        // The hidden columns keep their places, as the visible ones pass them.
        assertEquals(listOf(listOf("moons", "kind", "name", "year")), orders)
        assertEquals(ProgressBarRangeInfo(2f, 1f..2f, 0) to "2 / 2", place())
        adjust(-0.05f)
        assertEquals(listOf("name", "kind", "moons", "year"), orders.last())
    }
}
