package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow

/**
 * A column of a [Table].
 *
 * @param key Names the column, for [TableSort].
 * @param label The column's header.
 * @param end Aligns the column to the end, for numbers, so that their digits line up.
 * @param sortable Makes its header a button that asks for the rows sorted by it.
 */
@Immutable
class TableColumn(
    val key: String,
    val label: String,
    val end: Boolean = false,
    val sortable: Boolean = false,
)

/** A row of a [Table]: its values, one for each column, in the columns' order. */
@Immutable
class TableRow(val id: String, val cells: List<String>)

enum class SortDirection { Ascending, Descending }

/** The column the rows are sorted by, by its key, and in which order. */
@Immutable
data class TableSort(val column: String, val direction: SortDirection)

/**
 * The sort a press on a column's header asks for: ascending, or the other way for the column the
 * rows are sorted by already. The same as the web libraries' `nextSort`.
 */
internal fun nextSort(sort: TableSort?, column: String): TableSort = TableSort(
    column,
    if (sort?.column == column && sort.direction == SortDirection.Ascending) SortDirection.Descending else SortDirection.Ascending,
)

/**
 * How much of the width each column takes: as many characters as its longest word, in a cell
 * or in its header with a sortable header's arrow, and four more for its padding. A column is
 * never narrower than its longest word, as the browser lays out a table, so no word breaks;
 * what does not fit on the line wraps between words.
 */
internal fun columnWeights(columns: List<TableColumn>, rows: List<TableRow>): List<Float> =
    columns.mapIndexed { index, column ->
        val words = rows.flatMap { it.cells.getOrElse(index) { "" }.split(' ') }.map { it.length }
        ((words + (column.label.length + if (column.sortable) 2 else 0)).max() + 4).toFloat()
    }

/**
 * Rows of data under a row of column headers, to read and compare across. The columns share the
 * width by their longest text, and a cell's text wraps. The header of a sortable column is a button that asks for the
 * rows sorted by it, ascending first and then the other way; the header they are sorted by shows
 * an arrow, and a screen reader hears the order after its name. The rows are shown in the order
 * given: the app sorts them.
 *
 * @param label Names the table for a screen reader.
 * @param sort The column the app sorted the rows by, which its header shows.
 * @param onSortChange Called with the sort a press on a sortable column's header asks for.
 * @param empty Said in the table while it has no rows.
 * @param ascendingLabel Said after the name of a column sorted ascending.
 * @param descendingLabel Said after the name of a column sorted descending.
 */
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
) {
    val colors = LocalColors.current
    var internalPage by remember { mutableStateOf(1) }
    val total = totalRows ?: rows.size
    val pageCount = if (pageSize != null && pageSize > 0) maxOf(1, (total + pageSize - 1) / pageSize) else 1
    val activePage = (page ?: internalPage).coerceIn(1, pageCount)
    val visibleRows = if (pageSize != null && pageSize > 0 && totalRows == null) {
        val from = (activePage - 1) * pageSize
        rows.subList(from.coerceAtMost(rows.size), (from + pageSize).coerceAtMost(rows.size))
    } else {
        rows
    }
    val selectedSet = remember(selectedRows) { selectedRows.toSet() }
    val selectedVisible = visibleRows.count { it.id in selectedSet }
    val allChecked = visibleRows.isNotEmpty() && selectedVisible == visibleRows.size
    val someChecked = selectedVisible > 0 && selectedVisible < visibleRows.size
    val weights = remember(columns, visibleRows) { columnWeights(columns, visibleRows) }
    val baseCellStyle = Typography.body.resolved(colors.tableText)
    val endCellStyle = cellStyle(baseCellStyle, true)
    // A card's corners: a table is a card of rows.
    val shape = RoundedCornerShape(Radius.lg)
    BoxWithConstraints(
        modifier
            .fillMaxWidth()
            .clip(shape)
            .border(Border.widthThin, colors.tableBorder, shape)
            .background(colors.tableBackground)
            .semantics {
                contentDescription = if (stickyHeader || stickyFirstColumn) label else label
                collectionInfo = CollectionInfo(rowCount = visibleRows.size + 1, columnCount = columns.size)
            },
    ) {
        val useLazy = visibleRows.size >= 100 && constraints.hasBoundedHeight
        Column(Modifier.fillMaxWidth()) {
            Row(
                Modifier.fillMaxWidth().background(colors.tableHeaderBackground),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (selectable) {
                    Box(Modifier.padding(horizontal = Space.s2, vertical = Space.s1)) {
                        Checkbox(
                            checked = allChecked,
                            indeterminate = someChecked,
                            label = selectAllLabel,
                            onCheckedChange = {
                                val next = selectedRows.toMutableSet()
                                if (allChecked) visibleRows.forEach { next.remove(it.id) }
                                else visibleRows.forEach { next.add(it.id) }
                                onSelectedRowsChange?.invoke(next.toList())
                            },
                        )
                    }
                }
                columns.forEachIndexed { index, column ->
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
                        modifier = Modifier.weight(weights[index]).semantics {
                            collectionItemInfo = CollectionItemInfo(0, 1, index, 1)
                        },
                    )
                }
            }
            if (visibleRows.isEmpty() && empty != null) {
                TableDivider()
                BasicText(
                    text = empty,
                    modifier = Modifier.fillMaxWidth().padding(horizontal = Space.s3, vertical = Space.s2),
                    style = Typography.body.resolved(colors.textSecondary).copy(textAlign = TextAlign.Center),
                )
            } else if (useLazy) {
                LazyColumn(Modifier.weight(1f).fillMaxWidth()) {
                    itemsIndexed(visibleRows, key = { _, row -> row.id }) { rowIndex, row ->
                        val isSelected = selectable && row.id in selectedSet
                        TableDivider()
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .background(if (isSelected) colors.tableHeaderBackground else colors.tableBackground),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            if (selectable) {
                                Box(Modifier.padding(horizontal = Space.s2, vertical = Space.s1)) {
                                    Checkbox(
                                        checked = isSelected,
                                        label = "$selectRowLabel ${row.cells.firstOrNull() ?: row.id}",
                                        onCheckedChange = {
                                            val next = if (isSelected) selectedRows.filterNot { it == row.id } else selectedRows + row.id
                                            onSelectedRowsChange?.invoke(next)
                                        },
                                    )
                                }
                            }
                            columns.forEachIndexed { index, column ->
                                BasicText(
                                    text = row.cells.getOrElse(index) { "" },
                                    modifier = Modifier
                                        .weight(weights[index])
                                        .padding(horizontal = Space.s3, vertical = Space.s2)
                                        .semantics { collectionItemInfo = CollectionItemInfo(rowIndex + 1, 1, index, 1) },
                                    style = if (column.end) endCellStyle else baseCellStyle,
                                )
                            }
                        }
                    }
                }
            } else {
                visibleRows.forEachIndexed { rowIndex, row ->
                    val isSelected = selectable && row.id in selectedSet
                    TableDivider()
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .background(if (isSelected) colors.tableHeaderBackground else colors.tableBackground),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (selectable) {
                            Box(Modifier.padding(horizontal = Space.s2, vertical = Space.s1)) {
                                Checkbox(
                                    checked = isSelected,
                                    label = "$selectRowLabel ${row.cells.firstOrNull() ?: row.id}",
                                    onCheckedChange = {
                                        val next = if (isSelected) selectedRows.filterNot { it == row.id } else selectedRows + row.id
                                        onSelectedRowsChange?.invoke(next)
                                    },
                                )
                            }
                        }
                        columns.forEachIndexed { index, column ->
                            BasicText(
                                text = row.cells.getOrElse(index) { "" },
                                modifier = Modifier
                                    .weight(weights[index])
                                    .padding(horizontal = Space.s3, vertical = Space.s2)
                                    .semantics { collectionItemInfo = CollectionItemInfo(rowIndex + 1, 1, index, 1) },
                                style = if (column.end) endCellStyle else baseCellStyle,
                            )
                        }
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
                            if (page == null) internalPage = next
                            onPageChange?.invoke(next)
                        },
                    )
                }
            }
        }
    }
}

/** A column's own type: aligned to the end, with every digit as wide, for numbers. */
private fun cellStyle(style: androidx.compose.ui.text.TextStyle, end: Boolean) =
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
