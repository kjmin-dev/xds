package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.isSpecified
import androidx.compose.ui.unit.offset
import kotlin.math.ceil
import kotlin.math.roundToInt

/**
 * A column of a [Table].
 *
 * @param key Names the column, for [TableSort], [TableFilter], and [TableCellEdit].
 * @param label The column's header.
 * @param end Aligns the column to the end, for numbers, so that their digits line up.
 * @param sortable Makes its header a button that asks for the rows sorted by it.
 * @param filterable Puts a filter over this column, or with false leaves it out of a [Table] with
 *   `filterable`, which decides when this is null.
 * @param editable Lets a person edit the cells of this column, or with false leaves it out of a
 *   [Table] with `editable`, which decides when this is null.
 * @param hideable With false the column cannot be hidden through `columnToggle` of [Table].
 * @param custom The app draws its cells, through `renderCell` of [Table]. The rows still give their
 *   text, which the table filters, names a row by and sizes the column for. The table does not edit
 *   such a cell.
 * @param minWidth The least the column takes, where its texts say too little of what `renderCell`
 *   draws.
 */
@Immutable
class TableColumn(
    val key: String,
    val label: String,
    val end: Boolean = false,
    val sortable: Boolean = false,
    val filterable: Boolean? = null,
    val editable: Boolean? = null,
    val hideable: Boolean? = null,
    val custom: Boolean = false,
    val minWidth: Dp = Dp.Unspecified,
)

/** A cell of a `custom` column, for the app to draw: which one it is, and its text in the row. */
@Immutable
data class TableCell(val rowId: String, val column: String, val value: String)

/** A row of a [Table]: its values, one for each column, in the columns' order. */
@Immutable
class TableRow(
    val id: String,
    val cells: List<String>,
    val details: String? = null,
)

enum class SortDirection { Ascending, Descending }

/** The column the rows are sorted by, by its key, and in which order. */
@Immutable
data class TableSort(val column: String, val direction: SortDirection)

/** An active per-column filter query for a [Table]. */
@Immutable
data class TableFilter(val column: String, val value: String)

/** An inline cell edit submitted from a [Table]. */
@Immutable
data class TableCellEdit(val rowId: String, val column: String, val value: String)

/**
 * The sort a press on a column's header asks for: ascending, or the other way for the column the
 * rows are sorted by already. The same as the web libraries' `nextSort`.
 */
internal fun nextSort(sort: TableSort?, column: String): TableSort = TableSort(
    column,
    if (sort?.column == column && sort.direction == SortDirection.Ascending) SortDirection.Descending else SortDirection.Ascending,
)

/** Whether the table edits the cells of a column: never those the app draws. */
private fun TableColumn.isEdited(table: Boolean) = !custom && (editable ?: table)

/** What a column's texts ask of its width: see [columnWidths]. */
internal class ColumnNeed(
    /** The column's share of a table wide enough: the characters of its longest word, and its padding. */
    val weight: Float,
    /** The least the column can be, in pixels, for none of its words to break. */
    val least: Int,
)

/**
 * The width of each column of a table `room` pixels wide. The columns share the room by their
 * weights, and one whose share is less than its longest word takes that much from the others.
 * Where the longest words do not fit side by side the columns are wider than the room, and the
 * table scrolls sideways, as the browser lays out a table.
 */
internal fun columnWidths(needs: List<ColumnNeed>, room: Int): List<Int> {
    if (needs.sumOf { it.least } >= room) return needs.map { it.least }
    val widths = needs.map { it.least }.toMutableList()
    var left = room
    var open = needs.indices.toList()
    var weights = open.sumOf { needs[it].weight.toDouble() }
    var short = open.filter { left * needs[it].weight / weights < needs[it].least }
    while (short.isNotEmpty()) {
        left -= short.sumOf { needs[it].least }
        open = open - short.toSet()
        weights = open.sumOf { needs[it].weight.toDouble() }
        short = open.filter { left * needs[it].weight / weights < needs[it].least }
    }
    // Whole pixels that add up to the room. What rounding would take from a column that is just
    // as wide as its longest word is left out of the next one.
    var given = 0
    var share = 0.0
    for (index in open) {
        share += left * needs[index].weight / weights
        widths[index] = maxOf(share.roundToInt() - given, needs[index].least)
        given += widths[index]
    }
    return widths
}

/**
 * Measures the longest words of columns in one style. Laying out every word of a long table
 * would take longer than drawing it, so the words are compared by the widths of their
 * characters, each laid out once, and only the few widest are laid out as words.
 */
private class WordWidths(private val measurer: TextMeasurer, private val style: TextStyle) {
    private val characters = HashMap<Char, Float>()
    private val words = HashMap<String, Int>()

    fun width(text: String): Int = words.getOrPut(text) {
        ceil(measurer.measure(text, style, softWrap = false, maxLines = 1).multiParagraph.maxIntrinsicWidth).toInt()
    }

    /** The most characters a word of `texts` has, and the width of the widest. */
    fun longest(texts: Sequence<String>): Pair<Int, Int> {
        var length = 0
        val widest = ArrayList<Pair<String, Float>>(CANDIDATES + 1)
        for (text in texts) {
            var start = 0
            var width = 0f
            for (index in 0..text.length) {
                if (index < text.length && !text[index].isWhitespace()) {
                    val character = text[index]
                    width += characters.getOrPut(character) { width(character.toString()).toFloat() }
                    continue
                }
                length = maxOf(length, index - start)
                if (index > start && (widest.size < CANDIDATES || width > widest.last().second)) {
                    val word = text.substring(start, index)
                    if (widest.none { it.first == word }) {
                        widest += word to width
                        widest.sortByDescending { it.second }
                        if (widest.size > CANDIDATES) widest.removeAt(CANDIDATES)
                    }
                }
                start = index + 1
                width = 0f
            }
        }
        return length to (widest.maxOfOrNull { width(it.first) } ?: 0)
    }

    private companion object {
        /** Kerning moves a word by less than what parts the first of these from the last. */
        const val CANDIDATES = 4
    }
}

@Composable
private fun rememberWordWidths(style: TextStyle): WordWidths {
    val measurer = rememberTextMeasurer()
    // A change of color alone measures nothing again.
    val plain = style.copy(color = Color.Unspecified)
    return remember(measurer, plain) { WordWidths(measurer, plain) }
}

/** What is left of a part of the table once `past` pixels at its top or its leading edge are cut off. */
private class Rest(private val past: Float, private val vertical: Boolean) : Shape {
    override fun createOutline(size: Size, layoutDirection: LayoutDirection, density: Density): Outline =
        Outline.Rectangle(
            when {
                vertical -> Rect(0f, past.coerceAtMost(size.height), size.width, size.height)
                layoutDirection == LayoutDirection.Ltr -> Rect(past.coerceAtMost(size.width), 0f, size.width, size.height)
                else -> Rect(0f, 0f, (size.width - past).coerceAtLeast(0f), size.height)
            },
        )
}

/**
 * The header over the rows, which stays at the top of what is seen of them while a page scrolls
 * them, until their end takes it along. Where the page leaves off is read as the header is
 * placed, which a scroll does again, so the header is never a frame behind.
 *
 * The rows are cut off under the header, rather than covered by it: so they take no press meant
 * for it, and it stays the first of the two for a screen reader, which reads what is drawn on
 * top last.
 */
@Composable
private fun StickyHeader(header: @Composable () -> Unit, rows: @Composable () -> Unit) {
    Layout({
        Column { header() }
        Box { rows() }
    }) { (headerPart, rowsPart), constraints ->
        val loose = constraints.copy(minHeight = 0)
        val top = headerPart.measure(loose)
        val body = rowsPart.measure(loose.offset(vertical = -top.height))
        layout(constraints.constrainWidth(maxOf(top.width, body.width)), top.height + body.height) {
            val hidden = coordinates?.takeIf { it.isAttached }?.let { area ->
                val seen = area.boundsInRoot()
                if (seen.isEmpty) 0 else (seen.top - area.positionInRoot().y).roundToInt()
            } ?: 0
            val by = hidden.coerceIn(0, body.height)
            top.placeWithLayer(0, by)
            body.placeWithLayer(0, top.height) {
                clip = by > 0
                shape = if (by > 0) Rest(by.toFloat(), vertical = true) else RectangleShape
            }
        }
    }
}

/**
 * The cells of a row: `first`, the first column and what comes before it, and the `others`.
 * With `scroll`, how far the table is scrolled sideways, `first` stays at the leading edge and
 * the others are cut off beside it, for the reasons [StickyHeader] cuts off the rows.
 */
@Composable
private fun TableCells(
    scroll: ScrollState?,
    modifier: Modifier,
    first: @Composable RowScope.() -> Unit,
    others: @Composable RowScope.() -> Unit,
) {
    if (scroll == null) {
        Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            first()
            others()
        }
        return
    }
    Layout(
        {
            Row(verticalAlignment = Alignment.CenterVertically, content = first)
            Row(verticalAlignment = Alignment.CenterVertically, content = others)
        },
        modifier.fillMaxWidth(),
    ) { (firstPart, othersPart), constraints ->
        val lead = firstPart.measure(Constraints())
        val rest = othersPart.measure(Constraints())
        val height = maxOf(lead.height, rest.height)
        layout(constraints.constrainWidth(lead.width + rest.width), height) {
            val by = scroll.value.coerceIn(0, rest.width)
            lead.placeRelativeWithLayer(by, (height - lead.height) / 2)
            rest.placeRelativeWithLayer(lead.width, (height - rest.height) / 2) {
                clip = by > 0
                shape = if (by > 0) Rest(by.toFloat(), vertical = false) else RectangleShape
            }
        }
    }
}

private sealed interface TableDisplayItem {
    data class GroupHeader(val value: String, val count: Int) : TableDisplayItem
    data class DataRow(val row: TableRow, val rowIndex: Int) : TableDisplayItem
}

/**
 * Rows of data under a row of column headers, to read and compare across. The columns share the
 * width by their longest text, and a cell's text wraps between words: where the longest words do
 * not fit side by side, the table scrolls sideways. The header of a sortable column is a button
 * that asks for the rows sorted by it, ascending first and then the other way; the header they are
 * sorted by shows an arrow, and a screen reader hears the order after its name. The rows are shown
 * in the order given: the app sorts them.
 *
 * A table with less height than its rows need, from its `modifier` or from what it is in, scrolls
 * them itself, and draws only those in view from 100 rows. In a page that scrolls it is as high as
 * its rows.
 *
 * @param label Names the table for a screen reader.
 * @param sort The column the app sorted the rows by, which its header shows.
 * @param onSortChange Called with the sort a press on a sortable column's header asks for.
 * @param empty Said in the table while it has no rows.
 * @param ascendingLabel Said after the name of a column sorted ascending.
 * @param descendingLabel Said after the name of a column sorted descending.
 * @param stickyHeader Keeps the header row and its filters in view while the rows scroll, in the
 *   table's own scroll and in that of the page it is on.
 * @param stickyFirstColumn Keeps the first column, with the checkbox and the expand button before
 *   it, at the leading edge while the table scrolls sideways. Where they would take more than two
 *   thirds of the table they scroll with the rest, which would have no room to be read in.
 * @param onCellEdit Called with the text of an edited cell on Enter, once the person leaves it, or
 *   before another cell opens. Escape leaves the cell as it was.
 * @param renderCell Draws the cells of each column that is `custom`. It may hold controls: a press
 *   on one does not press the row.
 * @param onRowPress Makes each row a button, and gets its id, unless the table edits every column.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Table(
    label: String,
    columns: List<TableColumn>,
    rows: List<TableRow>,
    modifier: Modifier = Modifier,
    sort: TableSort? = null,
    onSortChange: (TableSort) -> Unit = {},
    empty: String? = null,
    ascendingLabel: String = LocalLabels.current.sortedAscending,
    descendingLabel: String = LocalLabels.current.sortedDescending,
    stickyHeader: Boolean = false,
    stickyFirstColumn: Boolean = false,
    selectable: Boolean = false,
    selectedRows: List<String> = emptyList(),
    selectAllLabel: String = LocalLabels.current.selectAll,
    selectRowLabel: String = LocalLabels.current.selectRow,
    onSelectedRowsChange: ((List<String>) -> Unit)? = null,
    page: Int? = null,
    pageSize: Int? = null,
    totalRows: Int? = null,
    onPageChange: ((Int) -> Unit)? = null,
    expandable: Boolean = false,
    expandedRows: List<String>? = null,
    onExpandedRowsChange: ((List<String>) -> Unit)? = null,
    expandRowLabel: String = LocalLabels.current.expandRow,
    collapseRowLabel: String = LocalLabels.current.collapseRow,
    filterable: Boolean = false,
    filters: List<TableFilter>? = null,
    onFiltersChange: ((List<TableFilter>) -> Unit)? = null,
    filterColumnLabel: String = LocalLabels.current.filterColumn,
    columnToggle: Boolean = false,
    hiddenColumns: List<String>? = null,
    onHiddenColumnsChange: ((List<String>) -> Unit)? = null,
    columnsLabel: String = LocalLabels.current.columns,
    groupBy: String? = null,
    editable: Boolean = false,
    onCellEdit: ((TableCellEdit) -> Unit)? = null,
    editCellLabel: String = LocalLabels.current.editCell,
    renderCell: (@Composable (TableCell) -> Unit)? = null,
    onRowPress: ((String) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    var internalPage by remember { mutableStateOf(1) }
    var internalExpandedRows by remember { mutableStateOf(emptyList<String>()) }
    var internalFilters by remember { mutableStateOf(emptyList<TableFilter>()) }
    var internalHiddenColumns by remember { mutableStateOf(emptyList<String>()) }
    var columnMenuOpen by remember { mutableStateOf(false) }
    var editingCell by remember { mutableStateOf<Pair<String, String>?>(null) }
    var editingValue by remember { mutableStateOf("") }

    val activeExpandedRows = expandedRows ?: internalExpandedRows
    val expandedSet = remember(activeExpandedRows) { activeExpandedRows.toSet() }
    val activeFilters = filters ?: internalFilters
    val filterMap = remember(activeFilters) { activeFilters.associate { it.column to it.value } }
    val activeHiddenColumns = hiddenColumns ?: internalHiddenColumns
    val hiddenSet = remember(activeHiddenColumns) { activeHiddenColumns.toSet() }

    val visibleColumns = remember(columns, hiddenSet) {
        columns.withIndex().filter { it.value.key !in hiddenSet }
    }
    fun canFilter(column: TableColumn) = column.filterable ?: filterable
    // A press on a cell the table edits opens it, so one of others is left to press the row by.
    val pressRow = onRowPress.takeIf { visibleColumns.any { !it.value.isEdited(editable) } }
    val toggleableColumns = remember(columns) { columns.filter { it.hideable != false } }

    val filteredRows = remember(rows, columns, activeFilters) {
        // Compared as a Combobox's options are, so "jose" finds "José".
        val nonBlank = activeFilters.map { it.column to foldText(it.value) }.filter { it.second.isNotEmpty() }
        if (nonBlank.isEmpty()) {
            rows
        } else {
            val colIndices = columns.withIndex().associate { it.value.key to it.index }
            rows.filter { row ->
                nonBlank.all { (column, wanted) ->
                    val idx = colIndices[column] ?: return@all true
                    wanted in foldText(row.cells.getOrElse(idx) { "" })
                }
            }
        }
    }

    val total = totalRows ?: filteredRows.size
    val pageCount = if (pageSize != null && pageSize > 0) maxOf(1, (total + pageSize - 1) / pageSize) else 1
    val activePage = (page ?: internalPage).coerceIn(1, pageCount)
    val visibleRows = if (pageSize != null && pageSize > 0 && totalRows == null) {
        val from = (activePage - 1) * pageSize
        filteredRows.subList(from.coerceAtMost(filteredRows.size), (from + pageSize).coerceAtMost(filteredRows.size))
    } else {
        filteredRows
    }

    val displayItems: List<TableDisplayItem> = remember(visibleRows, columns, groupBy) {
        val groupColIndex = if (groupBy != null) columns.indexOfFirst { it.key == groupBy } else -1
        if (groupColIndex < 0) {
            visibleRows.mapIndexed { idx, row -> TableDisplayItem.DataRow(row, idx) }
        } else {
            val groups = LinkedHashMap<String, MutableList<TableRow>>()
            for (row in visibleRows) {
                val key = row.cells.getOrElse(groupColIndex) { "" }
                groups.getOrPut(key) { mutableListOf() }.add(row)
            }
            buildList<TableDisplayItem> {
                var rowIndex = 0
                for ((groupKey, groupRows) in groups) {
                    add(TableDisplayItem.GroupHeader(groupKey, groupRows.size))
                    for (row in groupRows) {
                        add(TableDisplayItem.DataRow(row, rowIndex++))
                    }
                }
            }
        }
    }

    val selectedSet = remember(selectedRows) { selectedRows.toSet() }
    val selectedVisible = visibleRows.count { it.id in selectedSet }
    val allChecked = visibleRows.isNotEmpty() && selectedVisible == visibleRows.size
    val someChecked = selectedVisible > 0 && selectedVisible < visibleRows.size
    val baseCellStyle = Typography.body.resolved(colors.tableText)
    val endCellStyle = cellStyle(baseCellStyle, true)
    val density = LocalDensity.current
    val cellWords = rememberWordWidths(baseCellStyle)
    val endCellWords = rememberWordWidths(endCellStyle)
    val headerWords = rememberWordWidths(Typography.label.resolved(colors.tableHeaderText))
    val cellPadding = with(density) { Space.s3.roundToPx() * 2 }
    val arrowRoom = with(density) { Space.s1.roundToPx() + sizes.iconXs.roundToPx() }
    val filterRoom = with(density) { Space.s16.roundToPx() + Space.s2.roundToPx() * 2 }
    val needs = remember(
        visibleColumns, visibleRows, cellWords, endCellWords, headerWords, cellPadding, arrowRoom, filterRoom, filterable,
    ) {
        visibleColumns.map { (origIndex, column) ->
            val texts = visibleRows.asSequence().map { it.cells.getOrElse(origIndex) { "" } }
            val (length, width) = (if (column.end) endCellWords else cellWords).longest(texts)
            // A header is one line, with the arrow of a sortable one.
            val header = headerWords.width(column.label) + if (column.sortable) arrowRoom else 0
            val filter = if (canFilter(column)) filterRoom else 0
            ColumnNeed(
                weight = (maxOf(length, column.label.length + if (column.sortable) 2 else 0) + 4).toFloat(),
                least = maxOf(
                    maxOf(width, header) + cellPadding,
                    filter,
                    if (column.minWidth.isSpecified) with(density) { column.minWidth.roundToPx() } else 0,
                ),
            )
        }
    }
    val expandWidth = maxOf(sizes.controlSm, sizes.targetMin)
    val selectWidth = sizes.targetMin + Space.s2 * 2

    fun toggleExpanded(rowId: String) {
        val next = if (rowId in expandedSet) {
            activeExpandedRows.filterNot { it == rowId }
        } else {
            activeExpandedRows + rowId
        }
        if (expandedRows == null) internalExpandedRows = next
        onExpandedRowsChange?.invoke(next)
    }

    fun updateFilter(columnKey: String, query: String) {
        val next = buildList {
            var replaced = false
            for (f in activeFilters) {
                if (f.column == columnKey) {
                    if (query.isNotEmpty()) add(TableFilter(columnKey, query))
                    replaced = true
                } else {
                    add(f)
                }
            }
            if (!replaced && query.isNotEmpty()) {
                add(TableFilter(columnKey, query))
            }
        }
        if (filters == null) internalFilters = next
        onFiltersChange?.invoke(next)
    }

    fun toggleColumnHidden(columnKey: String) {
        val next = if (columnKey in hiddenSet) {
            activeHiddenColumns.filterNot { it == columnKey }
        } else {
            activeHiddenColumns + columnKey
        }
        if (hiddenColumns == null) internalHiddenColumns = next
        onHiddenColumnsChange?.invoke(next)
    }

    fun commitEdit() {
        val active = editingCell ?: return
        // Closed first: closing takes the focus from it, and the text is handed over once.
        editingCell = null
        onCellEdit?.invoke(TableCellEdit(rowId = active.first, column = active.second, value = editingValue))
    }

    // A card's corners: a table is a card of rows.
    val shape = RoundedCornerShape(Radius.lg)
    BoxWithConstraints(
        modifier
            .fillMaxWidth()
            .clip(shape)
            .border(Border.widthThin, colors.tableBorder, shape)
            .background(colors.tableBackground)
            .semantics {
                contentDescription = label
                collectionInfo = CollectionInfo(rowCount = visibleRows.size + 1, columnCount = visibleColumns.size)
            },
    ) {
        val before = with(density) {
            (if (expandable) expandWidth.roundToPx() else 0) + if (selectable) selectWidth.roundToPx() else 0
        }
        val leastWidth = before + needs.sumOf { it.least }
        val room = if (constraints.hasBoundedWidth) constraints.maxWidth else leastWidth
        val widths = remember(needs, room, before) { columnWidths(needs, room - before) }
        val columnWidths = with(density) { widths.map { it.toDp() } }
        val across = rememberScrollState()
        val scrollsAcross = leastWidth > room
        val stuckAcross = across.takeIf {
            stickyFirstColumn && scrollsAcross && (before + (widths.firstOrNull() ?: 0)) * 3 <= room * 2
        }
        val scrollsRows = constraints.hasBoundedHeight
        val useLazy = visibleRows.size >= 100 && scrollsRows

        @Composable
        fun RenderHeaderCell(visibleIndex: Int) {
            val column = visibleColumns[visibleIndex].value
            val direction = sort?.takeIf { it.column == column.key }?.direction
            TableHeader(
                column = column,
                direction = direction,
                order = when (direction) {
                    SortDirection.Ascending -> ascendingLabel
                    SortDirection.Descending -> descendingLabel
                    null -> null
                },
                onPress = { onSortChange(nextSort(sort, column.key)) },
                modifier = Modifier.width(columnWidths[visibleIndex]).semantics {
                    collectionItemInfo = CollectionItemInfo(0, 1, visibleIndex, 1)
                },
            )
        }

        @Composable
        fun RenderFilterCell(visibleIndex: Int) {
            val column = visibleColumns[visibleIndex].value
            Box(Modifier.width(columnWidths[visibleIndex]).padding(horizontal = Space.s2, vertical = Space.s1)) {
                if (canFilter(column)) {
                    TableInlineInput(
                        value = filterMap[column.key] ?: "",
                        onValueChange = { updateFilter(column.key, it) },
                        placeholder = filterColumnLabel,
                        accessibilityLabel = "$filterColumnLabel: ${column.label}",
                    )
                }
            }
        }

        @Composable
        fun RenderHeader() {
            TableCells(
                stuckAcross,
                Modifier.background(colors.tableHeaderBackground),
                first = {
                    if (expandable) Spacer(Modifier.width(expandWidth))
                    if (selectable) {
                        SelectCell(
                            checked = allChecked,
                            indeterminate = someChecked,
                            label = selectAllLabel,
                            width = selectWidth,
                            onCheckedChange = {
                                val next = selectedRows.toMutableSet()
                                if (allChecked) visibleRows.forEach { next.remove(it.id) }
                                else visibleRows.forEach { next.add(it.id) }
                                onSelectedRowsChange?.invoke(next.toList())
                            },
                        )
                    }
                    if (visibleColumns.isNotEmpty()) RenderHeaderCell(0)
                },
                others = { for (index in 1..visibleColumns.lastIndex) RenderHeaderCell(index) },
            )
            if (visibleColumns.any { canFilter(it.value) }) {
                TableDivider()
                TableCells(
                    stuckAcross,
                    Modifier.background(colors.tableHeaderBackground),
                    first = {
                        if (expandable) Spacer(Modifier.width(expandWidth))
                        if (selectable) Spacer(Modifier.width(selectWidth))
                        if (visibleColumns.isNotEmpty()) RenderFilterCell(0)
                    },
                    others = { for (index in 1..visibleColumns.lastIndex) RenderFilterCell(index) },
                )
            }
        }
        @Composable
        fun RenderCell(row: TableRow, rowIndex: Int, visibleIndex: Int) {
            val (origIndex, column) = visibleColumns[visibleIndex]
            val cellValue = row.cells.getOrElse(origIndex) { "" }
            val canEdit = column.isEdited(editable)
            val cell = row.id to column.key
            val isEditing = canEdit && editingCell == cell
            if (isEditing) {
                CellEditor(
                    value = editingValue,
                    onValueChange = { editingValue = it },
                    label = "$editCellLabel: ${column.label}",
                    // Not for the cell that opened in its place, which takes the focus from it.
                    onCommit = { if (editingCell == cell) commitEdit() },
                    onCancel = { editingCell = null },
                    modifier = Modifier
                        .width(columnWidths[visibleIndex])
                        .padding(horizontal = Space.s2, vertical = Space.s1),
                )
            } else if (canEdit) {
                Box(
                    Modifier
                        .width(columnWidths[visibleIndex])
                        .focusRing(RoundedCornerShape(Radius.sm))
                        .clickable(role = Role.Button) {
                            // A touch does not take the focus from the cell that is open.
                            commitEdit()
                            editingCell = cell
                            editingValue = cellValue
                        }
                        .padding(horizontal = Space.s3, vertical = Space.s2)
                        .semantics {
                            collectionItemInfo = CollectionItemInfo(rowIndex + 1, 1, visibleIndex, 1)
                            contentDescription = "$cellValue, $editCellLabel: ${column.label}"
                        },
                    contentAlignment = if (column.end) Alignment.CenterEnd else Alignment.CenterStart,
                ) {
                    BasicText(
                        text = cellValue,
                        style = if (column.end) endCellStyle else baseCellStyle,
                    )
                }
            } else if (column.custom && renderCell != null) {
                Box(
                    Modifier
                        .width(columnWidths[visibleIndex])
                        .padding(horizontal = Space.s3, vertical = Space.s2)
                        .semantics { collectionItemInfo = CollectionItemInfo(rowIndex + 1, 1, visibleIndex, 1) },
                    contentAlignment = if (column.end) Alignment.CenterEnd else Alignment.CenterStart,
                ) { renderCell(TableCell(row.id, column.key, cellValue)) }
            } else {
                BasicText(
                    text = cellValue,
                    modifier = Modifier
                        .width(columnWidths[visibleIndex])
                        .padding(horizontal = Space.s3, vertical = Space.s2)
                        .semantics { collectionItemInfo = CollectionItemInfo(rowIndex + 1, 1, visibleIndex, 1) },
                    style = if (column.end) endCellStyle else baseCellStyle,
                )
            }
        }

        @Composable
        fun RenderDataRow(row: TableRow, rowIndex: Int) {
            val isSelected = selectable && row.id in selectedSet
            val isExpanded = expandable && row.id in expandedSet
            val interactions = remember { MutableInteractionSource() }
            val hovered by interactions.collectIsHoveredAsState()
            val pressed by interactions.collectIsPressedAsState()
            val filled = isSelected || (pressRow != null && (hovered || pressed))
            TableDivider()
            TableCells(
                stuckAcross,
                Modifier
                    .then(if (pressRow != null) Modifier.focusRing(RectangleShape) else Modifier)
                    .background(if (filled) colors.tableHeaderBackground else colors.tableBackground)
                    .then(
                        if (pressRow != null) {
                            Modifier.clickable(interactions, indication = null, role = Role.Button) { pressRow(row.id) }
                        } else {
                            Modifier
                        },
                    ),
                first = {
                    if (expandable) {
                        Box(Modifier.width(expandWidth), contentAlignment = Alignment.Center) {
                            if (row.details != null) {
                                IconButton(
                                    icon = if (isExpanded) IconName.ChevronDown else IconName.ChevronRight,
                                    label = if (isExpanded) collapseRowLabel else expandRowLabel,
                                    onClick = { toggleExpanded(row.id) },
                                    variant = ButtonVariant.Ghost,
                                    size = ControlSize.Sm,
                                )
                            }
                        }
                    }
                    if (selectable) {
                        SelectCell(
                            checked = isSelected,
                            indeterminate = false,
                            label = "$selectRowLabel ${row.cells.firstOrNull() ?: row.id}",
                            width = selectWidth,
                            onCheckedChange = {
                                val next = if (isSelected) selectedRows.filterNot { it == row.id } else selectedRows + row.id
                                onSelectedRowsChange?.invoke(next)
                            },
                        )
                    }
                    if (visibleColumns.isNotEmpty()) RenderCell(row, rowIndex, 0)
                },
                others = { for (index in 1..visibleColumns.lastIndex) RenderCell(row, rowIndex, index) },
            )
            if (isExpanded && row.details != null) {
                TableDivider()
                Box(
                    Modifier
                        .fillMaxWidth()
                        .background(colors.tableHeaderBackground)
                        .padding(
                            start = Space.s3 + expandWidth,
                            end = Space.s3,
                            top = Space.s2,
                            bottom = Space.s2,
                        ),
                ) {
                    BasicText(
                        text = row.details,
                        style = Typography.body.resolved(colors.textSecondary),
                    )
                }
            }
        }

        @Composable
        fun RenderGroupHeader(header: TableDisplayItem.GroupHeader) {
            TableDivider()
            Box(
                Modifier
                    .fillMaxWidth()
                    .background(colors.tableHeaderBackground)
                    .padding(horizontal = Space.s3, vertical = Space.s2)
                    .semantics { heading() },
            ) {
                BasicText(
                    text = "${header.value.ifEmpty { "—" }} (${header.count})",
                    style = Typography.label.resolved(colors.tableHeaderText),
                )
            }
        }

        @Composable
        fun RenderItem(item: TableDisplayItem) {
            when (item) {
                is TableDisplayItem.GroupHeader -> RenderGroupHeader(item)
                is TableDisplayItem.DataRow -> RenderDataRow(item.row, item.rowIndex)
            }
        }

        @Composable
        fun RenderRows(withHeader: Boolean) {
            if (useLazy) {
                LazyColumn(Modifier.fillMaxWidth()) {
                    if (withHeader) item(key = "header") { Column { RenderHeader() } }
                    items(
                        displayItems,
                        key = { item ->
                            when (item) {
                                is TableDisplayItem.GroupHeader -> "group:${item.value}"
                                is TableDisplayItem.DataRow -> "row:${item.row.id}"
                            }
                        },
                    ) { item -> Column { RenderItem(item) } }
                }
                return
            }
            Column(if (scrollsRows) Modifier.verticalScroll(rememberScrollState()) else Modifier) {
                if (withHeader) RenderHeader()
                if (visibleRows.isEmpty() && empty != null) {
                    TableDivider()
                    BasicText(
                        text = empty,
                        modifier = Modifier.fillMaxWidth().padding(horizontal = Space.s3, vertical = Space.s2),
                        style = Typography.body.resolved(colors.textSecondary).copy(textAlign = TextAlign.Center),
                    )
                } else {
                    displayItems.forEach { RenderItem(it) }
                }
            }
        }
        Column(Modifier.fillMaxWidth()) {
            if (columnToggle) {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .background(colors.tableHeaderBackground)
                        .padding(horizontal = Space.s3, vertical = Space.s1),
                    horizontalArrangement = Arrangement.End,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Button(
                        label = columnsLabel,
                        onClick = { columnMenuOpen = !columnMenuOpen },
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                        iconStart = IconName.SlidersHorizontal,
                    )
                }
                if (columnMenuOpen) {
                    TableDivider()
                    FlowRow(
                        Modifier
                            .fillMaxWidth()
                            .background(colors.tableBackground)
                            .padding(horizontal = Space.s3, vertical = Space.s2),
                        horizontalArrangement = Arrangement.spacedBy(Space.s3),
                        verticalArrangement = Arrangement.spacedBy(Space.s1),
                    ) {
                        toggleableColumns.forEach { col ->
                            val isVisible = col.key !in hiddenSet
                            Checkbox(
                                checked = isVisible,
                                label = col.label,
                                onCheckedChange = { toggleColumnHidden(col.key) },
                            )
                        }
                    }
                }
                TableDivider()
            }
            Box(
                Modifier
                    // What is under the rows keeps its room, and the rows scroll in what is left.
                    .then(if (scrollsRows) Modifier.weight(1f, fill = false) else Modifier)
                    .then(if (scrollsAcross) Modifier.horizontalScroll(across) else Modifier),
            ) {
                Box(Modifier.width(with(density) { maxOf(room, leastWidth).toDp() })) {
                    if (stickyHeader) {
                        StickyHeader({ RenderHeader() }) { RenderRows(withHeader = false) }
                    } else {
                        RenderRows(withHeader = true)
                    }
                }
            }
            if (pageSize != null && pageSize > 0 && pageCount > 1) {
                TableDivider()
                Row(
                    Modifier.fillMaxWidth().padding(horizontal = Space.s3, vertical = Space.s2),
                    horizontalArrangement = Arrangement.End,
                ) {
                    Pagination(
                        count = pageCount,
                        value = activePage,
                        onValueChange = { next ->
                            commitEdit()
                            if (page == null) internalPage = next
                            onPageChange?.invoke(next)
                        },
                    )
                }
            }
        }
    }
}

/** The checkbox of a row or of the header, named by `label` for a screen reader only. */
@Composable
private fun SelectCell(
    checked: Boolean,
    indeterminate: Boolean,
    label: String,
    width: Dp,
    onCheckedChange: (Boolean) -> Unit,
) {
    Box(Modifier.width(width).padding(horizontal = Space.s2, vertical = Space.s1)) {
        Checkbox(
            checked = checked,
            indeterminate = indeterminate,
            onCheckedChange = onCheckedChange,
            modifier = Modifier.semantics { contentDescription = label },
        )
    }
}

/**
 * A cell while it is edited: a field, which takes the focus, and the buttons that keep what is
 * typed or drop it. The buttons are a part of the field: going to one of them does not leave it.
 */
@Composable
private fun CellEditor(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    onCommit: () -> Unit,
    onCancel: () -> Unit,
    modifier: Modifier,
) {
    val labels = LocalLabels.current
    val field = remember { FocusRequester() }
    val edit = remember { FieldEdit(value, caret = value.length) }
    // Null until the field has had it. A press on a button takes the focus from the field before it
    // gives it to the button, so whether it left them is known once the press is dealt with.
    var focused by remember { mutableStateOf<Boolean?>(null) }
    LaunchedEffect(field) { field.requestFocus() }
    LaunchedEffect(focused) { if (focused == false) onCommit() }
    Row(
        modifier
            .onFocusChanged { if (it.hasFocus || focused != null) focused = it.hasFocus }
            .onPreviewKeyEvent { event ->
                when {
                    edit.composes(event) -> true
                    event.key != Key.Escape -> false
                    else -> {
                        if (event.type == KeyEventType.KeyDown) onCancel()
                        true
                    }
                }
            },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(Space.s1),
    ) {
        TableInlineInput(
            value = value,
            onValueChange = onValueChange,
            placeholder = "",
            accessibilityLabel = label,
            modifier = Modifier
                .weight(1f)
                .focusRequester(field)
                .onPreviewKeyEvent { event ->
                    val submits = event.key in EnterKeys
                    if (submits && event.type == KeyEventType.KeyDown) onCommit()
                    submits
                },
            edit = edit,
            onSubmit = onCommit,
        )
        IconButton(
            icon = IconName.Check,
            label = labels.confirm,
            onClick = onCommit,
            variant = ButtonVariant.Ghost,
            size = ControlSize.Sm,
        )
        IconButton(
            icon = IconName.X,
            label = labels.cancel,
            onClick = onCancel,
            variant = ButtonVariant.Ghost,
            size = ControlSize.Sm,
        )
    }
}

/** Compact inline text input for column filters and inline cell editing. */
@Composable
private fun TableInlineInput(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    accessibilityLabel: String,
    modifier: Modifier = Modifier,
    edit: FieldEdit = remember { FieldEdit(value) },
    onSubmit: (() -> Unit)? = null,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.sm)
    val style = Typography.body.resolved(colors.fieldText)
    BasicTextField(
        value = edit.shown(value),
        onValueChange = { if (edit.take(it)) onValueChange(it.text) },
        singleLine = true,
        textStyle = style,
        cursorBrush = SolidColor(colors.fieldBorderFocus),
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
        keyboardActions = KeyboardActions(onDone = { onSubmit?.invoke() }),
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.fieldBackground)
            .border(Border.widthThin, colors.fieldBorder, shape)
            .padding(horizontal = Space.s2, vertical = Space.s1)
            .semantics { contentDescription = accessibilityLabel },
        decorationBox = { innerTextField ->
            Box(contentAlignment = Alignment.CenterStart) {
                if (value.isEmpty() && placeholder.isNotEmpty()) {
                    BasicText(
                        text = placeholder,
                        style = Typography.body.resolved(colors.fieldPlaceholder),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                innerTextField()
            }
        },
    )
}

/** A column's own type: aligned to the end, with every digit as wide, for numbers. */
private fun cellStyle(style: TextStyle, end: Boolean) =
    if (end) style.copy(textAlign = TextAlign.End, fontFeatureSettings = "tnum") else style

@Composable
private fun TableDivider() {
    Box(Modifier.fillMaxWidth().height(Border.widthThin).background(LocalColors.current.tableBorder))
}

/** A column's header: a button when the column is sortable, with the arrow of its order. */
@Composable
private fun TableHeader(
    column: TableColumn,
    direction: SortDirection?,
    order: String?,
    onPress: () -> Unit,
    modifier: Modifier,
) {
    val colors = LocalColors.current
    val interactions = remember { MutableInteractionSource() }
    val hovered by interactions.collectIsHoveredAsState()
    val text = if (direction != null || (column.sortable && hovered)) colors.tableHeaderTextHover else colors.tableHeaderText
    val label = @Composable {
        BasicText(
            text = column.label,
            style = cellStyle(Typography.label.resolved(text), column.end),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
    Box(
        modifier
            .then(
                if (column.sortable) {
                    Modifier
                        .focusRing(RoundedCornerShape(Radius.sm))
                        .clickable(interactionSource = interactions, indication = null, role = Role.Button, onClick = onPress)
                        // The order after the column's name, as the web's aria-sort says it.
                        .clearAndSetSemantics {
                            desktopAccessibleDescription(column.label, state = order)
                            heading()
                            if (order != null) stateDescription = order
                        }
                } else {
                    Modifier.semantics(mergeDescendants = true) { heading() }
                },
            )
            .padding(horizontal = Space.s3, vertical = Space.s2),
        contentAlignment = if (column.end) Alignment.CenterEnd else Alignment.CenterStart,
    ) {
        if (!column.sortable) {
            label()
        } else {
            // The arrow before the text in a column aligned to the end, so the text lines up with
            // the numbers under it.
            Row(
                horizontalArrangement = Arrangement.spacedBy(Space.s1),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                val arrow = @Composable {
                    Icon(
                        when (direction) {
                            SortDirection.Ascending -> IconName.ArrowUp
                            SortDirection.Descending -> IconName.ArrowDown
                            null -> IconName.ArrowUpDown
                        },
                        size = IconSize.Xs,
                        color = text,
                    )
                }
                if (column.end) {
                    arrow()
                    label()
                } else {
                    label()
                    arrow()
                }
            }
        }
    }
}
