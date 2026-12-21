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
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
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
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow

/**
 * A column of a [Table].
 *
 * @param key Names the column, for [TableSort], [TableFilter], and [TableCellEdit].
 * @param label The column's header.
 * @param end Aligns the column to the end, for numbers, so that their digits line up.
 * @param sortable Makes its header a button that asks for the rows sorted by it.
 * @param filterable Allows filtering by this column when `filterable` is enabled on [Table].
 * @param editable Allows inline editing of cells in this column when `editable` is enabled on [Table].
 * @param hideable Allows toggling this column's visibility when `columnToggle` is enabled on [Table].
 */
@Immutable
class TableColumn(
    val key: String,
    val label: String,
    val end: Boolean = false,
    val sortable: Boolean = false,
    val filterable: Boolean = false,
    val editable: Boolean = false,
    val hideable: Boolean = false,
)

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

private fun visibleColumnWeights(
    visibleColumns: List<IndexedValue<TableColumn>>,
    rows: List<TableRow>,
): List<Float> = visibleColumns.map { (origIndex, column) ->
    val words = rows.flatMap { it.cells.getOrElse(origIndex) { "" }.split(' ') }.map { it.length }
    ((words + (column.label.length + if (column.sortable) 2 else 0)).max() + 4).toFloat()
}

private sealed interface TableDisplayItem {
    data class GroupHeader(val label: String, val count: Int) : TableDisplayItem
    data class DataRow(val row: TableRow, val rowIndex: Int) : TableDisplayItem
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
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val labels = LocalLabels.current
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
    val hasFilterableFlag = remember(columns) { columns.any { it.filterable } }
    val hasEditableFlag = remember(columns) { columns.any { it.editable } }
    val toggleableColumns = remember(columns) {
        val hideable = columns.filter { it.hideable }
        hideable.ifEmpty { columns }
    }

    val filteredRows = remember(rows, columns, activeFilters) {
        val nonBlank = activeFilters.filter { it.value.isNotBlank() }
        if (nonBlank.isEmpty()) {
            rows
        } else {
            val colIndices = columns.withIndex().associate { it.value.key to it.index }
            rows.filter { row ->
                nonBlank.all { filter ->
                    val idx = colIndices[filter.column] ?: return@all true
                    row.cells.getOrElse(idx) { "" }.contains(filter.value, ignoreCase = true)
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
                    add(TableDisplayItem.GroupHeader(groupKey.ifEmpty { "—" }, groupRows.size))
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
    val weights = remember(visibleColumns, visibleRows) { visibleColumnWeights(visibleColumns, visibleRows) }
    val baseCellStyle = Typography.body.resolved(colors.tableText)
    val endCellStyle = cellStyle(baseCellStyle, true)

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
        onCellEdit?.invoke(TableCellEdit(rowId = active.first, column = active.second, value = editingValue))
        editingCell = null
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
                contentDescription = if (stickyHeader || stickyFirstColumn) label else label
                collectionInfo = CollectionInfo(rowCount = visibleRows.size + 1, columnCount = visibleColumns.size)
            },
    ) {
        val useLazy = visibleRows.size >= 100 && constraints.hasBoundedHeight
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
            Row(
                Modifier.fillMaxWidth().background(colors.tableHeaderBackground),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (expandable) {
                    Spacer(Modifier.width(sizes.controlSm))
                }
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
                visibleColumns.forEachIndexed { visibleIndex, (_, column) ->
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
                        modifier = Modifier.weight(weights[visibleIndex]).semantics {
                            collectionItemInfo = CollectionItemInfo(0, 1, visibleIndex, 1)
                        },
                    )
                }
            }
            if (filterable) {
                TableDivider()
                Row(
                    Modifier.fillMaxWidth().background(colors.tableHeaderBackground),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (expandable) {
                        Spacer(Modifier.width(sizes.controlSm))
                    }
                    if (selectable) {
                        Spacer(Modifier.width(sizes.controlSm))
                    }
                    visibleColumns.forEachIndexed { visibleIndex, (_, column) ->
                        val colFilterable = column.filterable || !hasFilterableFlag
                        Box(
                            Modifier
                                .weight(weights[visibleIndex])
                                .padding(horizontal = Space.s2, vertical = Space.s1),
                        ) {
                            if (colFilterable) {
                                val query = filterMap[column.key] ?: ""
                                TableInlineInput(
                                    value = query,
                                    onValueChange = { updateFilter(column.key, it) },
                                    placeholder = filterColumnLabel,
                                    accessibilityLabel = "$filterColumnLabel: ${column.label}",
                                    onSubmit = null,
                                    onCancel = null,
                                )
                            }
                        }
                    }
                }
            }

            @Composable
            fun RenderDataRow(row: TableRow, rowIndex: Int) {
                val isSelected = selectable && row.id in selectedSet
                val isExpanded = expandable && row.id in expandedSet
                TableDivider()
                Row(
                    Modifier
                        .fillMaxWidth()
                        .background(if (isSelected) colors.tableHeaderBackground else colors.tableBackground),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (expandable) {
                        if (row.details != null) {
                            IconButton(
                                icon = if (isExpanded) IconName.ChevronDown else IconName.ChevronRight,
                                label = if (isExpanded) collapseRowLabel else expandRowLabel,
                                onClick = { toggleExpanded(row.id) },
                                variant = ButtonVariant.Ghost,
                                size = ControlSize.Sm,
                            )
                        } else {
                            Spacer(Modifier.width(sizes.controlSm))
                        }
                    }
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
                    visibleColumns.forEachIndexed { visibleIndex, (origIndex, column) ->
                        val cellValue = row.cells.getOrElse(origIndex) { "" }
                        val canEdit = editable && (column.editable || !hasEditableFlag)
                        val isEditing = canEdit && editingCell == (row.id to column.key)
                        if (isEditing) {
                            Row(
                                Modifier
                                    .weight(weights[visibleIndex])
                                    .padding(horizontal = Space.s2, vertical = Space.s1),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(Space.s1),
                            ) {
                                Box(Modifier.weight(1f)) {
                                    TableInlineInput(
                                        value = editingValue,
                                        onValueChange = { editingValue = it },
                                        placeholder = "",
                                        accessibilityLabel = "$editCellLabel: ${column.label}",
                                        onSubmit = ::commitEdit,
                                        onCancel = { editingCell = null },
                                    )
                                }
                                IconButton(
                                    icon = IconName.Check,
                                    label = labels.confirm,
                                    onClick = ::commitEdit,
                                    variant = ButtonVariant.Ghost,
                                    size = ControlSize.Sm,
                                )
                                IconButton(
                                    icon = IconName.X,
                                    label = labels.cancel,
                                    onClick = { editingCell = null },
                                    variant = ButtonVariant.Ghost,
                                    size = ControlSize.Sm,
                                )
                            }
                        } else if (canEdit) {
                            Box(
                                Modifier
                                    .weight(weights[visibleIndex])
                                    .focusRing(RoundedCornerShape(Radius.sm))
                                    .clickable(role = Role.Button) {
                                        editingCell = row.id to column.key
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
                        } else {
                            BasicText(
                                text = cellValue,
                                modifier = Modifier
                                    .weight(weights[visibleIndex])
                                    .padding(horizontal = Space.s3, vertical = Space.s2)
                                    .semantics { collectionItemInfo = CollectionItemInfo(rowIndex + 1, 1, visibleIndex, 1) },
                                style = if (column.end) endCellStyle else baseCellStyle,
                            )
                        }
                    }
                }
                if (isExpanded && row.details != null) {
                    TableDivider()
                    Box(
                        Modifier
                            .fillMaxWidth()
                            .background(colors.tableHeaderBackground)
                            .padding(
                                start = Space.s3 + sizes.controlSm,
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
                        text = "${header.label} (${header.count})",
                        style = Typography.label.resolved(colors.tableHeaderText),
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
                    items(
                        displayItems,
                        key = { item ->
                            when (item) {
                                is TableDisplayItem.GroupHeader -> "group:${item.label}"
                                is TableDisplayItem.DataRow -> "row:${item.row.id}"
                            }
                        },
                    ) { item ->
                        when (item) {
                            is TableDisplayItem.GroupHeader -> RenderGroupHeader(item)
                            is TableDisplayItem.DataRow -> RenderDataRow(item.row, item.rowIndex)
                        }
                    }
                }
            } else {
                displayItems.forEach { item ->
                    when (item) {
                        is TableDisplayItem.GroupHeader -> RenderGroupHeader(item)
                        is TableDisplayItem.DataRow -> RenderDataRow(item.row, item.rowIndex)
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

/** Compact inline text input for column filters and inline cell editing. */
@Composable
private fun TableInlineInput(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    accessibilityLabel: String,
    onSubmit: (() -> Unit)?,
    onCancel: (() -> Unit)?,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.sm)
    val style = Typography.body.resolved(colors.fieldText)
    BasicTextField(
        value = value,
        onValueChange = onValueChange,
        singleLine = true,
        textStyle = style,
        cursorBrush = SolidColor(colors.fieldBorderFocus),
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
        keyboardActions = KeyboardActions(onDone = { onSubmit?.invoke() }),
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.fieldBackground)
            .border(Border.widthThin, colors.fieldBorder, shape)
            .padding(horizontal = Space.s2, vertical = Space.s1)
            .onPreviewKeyEvent { event ->
                if (event.type == KeyEventType.KeyDown) {
                    when (event.key) {
                        Key.Enter -> {
                            onSubmit?.invoke()
                            onSubmit != null
                        }
                        Key.Escape -> {
                            onCancel?.invoke()
                            onCancel != null
                        }
                        else -> false
                    }
                } else {
                    false
                }
            }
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
