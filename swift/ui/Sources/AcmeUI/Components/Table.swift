import SwiftUI

public enum SortDirection: String, Sendable, Hashable {
    case ascending
    case descending
}

public struct TableSort: Sendable, Equatable, Hashable {
    public let column: String
    public let direction: SortDirection

    public init(column: String, direction: SortDirection) {
        self.column = column
        self.direction = direction
    }
}

public struct AcmeTableFilter: Sendable, Equatable, Hashable {
    public var column: String
    public var value: String

    public init(column: String, value: String) {
        self.column = column
        self.value = value
    }
}

public typealias TableFilter = AcmeTableFilter

public struct AcmeTableCellEdit: Sendable, Equatable, Hashable {
    public var rowId: String
    public var column: String
    public var value: String

    public init(rowId: String, column: String, value: String) {
        self.rowId = rowId
        self.column = column
        self.value = value
    }
}

public typealias TableCellEdit = AcmeTableCellEdit

public struct TableColumn: Sendable, Equatable, Hashable, Identifiable {
    public let key: String
    public let title: String
    public let sortable: Bool
    public let numeric: Bool
    public let minWidth: CGFloat
    public let filterable: Bool
    public let editable: Bool
    public let hideable: Bool

    public var id: String { key }

    public init(
        key: String,
        title: String,
        sortable: Bool = false,
        numeric: Bool = false,
        minWidth: CGFloat = 110,
        filterable: Bool = false,
        editable: Bool = false,
        hideable: Bool = false
    ) {
        self.key = key
        self.title = title
        self.sortable = sortable
        self.numeric = numeric
        self.minWidth = minWidth
        self.filterable = filterable
        self.editable = editable
        self.hideable = hideable
    }
}

public typealias AcmeTableColumn = TableColumn

public struct TableRow: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let cells: [String: String]
    public let details: String?

    public init(id: String, cells: [String: String], details: String? = nil) {
        self.id = id
        self.cells = cells
        self.details = details
    }
}

public typealias AcmeTableRow = TableRow

private struct EditingCell: Equatable {
    let rowId: String
    let column: String
}

/// What the body of a table lists: its rows, each group's under a header.
private enum TableItem {
    case group(key: String, count: Int)
    case row(TableRow)

    enum ID: Hashable {
        case group(String)
        case row(String)
    }

    var id: ID {
        switch self {
        case .group(let key, _): .group(key)
        case .row(let row): .row(row.id)
        }
    }
}

/// Horizontally scrollable data table with sortable headers, selection, pagination,
/// expandable rows, per-column filtering, column visibility toggle, row grouping,
/// and inline cell editing.
///
/// In a vertical `ScrollView` the table has the height of all its rows and scrolls with the page.
/// Anywhere else it scrolls its rows itself where they are taller than the height it is given.
/// Either way a table of 100 rows or more draws only those near the visible part.
public struct AcmeTable: View {
    private let label: String
    private let columns: [TableColumn]
    private let rows: [TableRow]
    private let sort: TableSort?
    private let onSortChange: ((TableSort) -> Void)?
    private let empty: String?
    private let ascendingLabel: String?
    private let descendingLabel: String?
    private let stickyHeader: Bool
    private let stickyFirstColumn: Bool
    private let selectable: Bool
    private let selectedRows: [String]
    private let selectAllLabel: String?
    private let selectRowLabel: String?
    private let onSelectedRowsChange: (([String]) -> Void)?
    private let page: Int?
    private let pageSize: Int?
    private let totalRows: Int?
    private let onPageChange: ((Int) -> Void)?
    private let expandable: Bool
    private let expandedRows: [String]?
    private let onExpandedRowsChange: (([String]) -> Void)?
    private let expandRowLabel: String?
    private let collapseRowLabel: String?
    private let filterable: Bool
    private let filters: [AcmeTableFilter]?
    private let onFiltersChange: (([AcmeTableFilter]) -> Void)?
    private let filterColumnLabel: String?
    private let columnToggle: Bool
    private let hiddenColumns: [String]?
    private let onHiddenColumnsChange: (([String]) -> Void)?
    private let columnsLabel: String?
    private let groupBy: String?
    private let editable: Bool
    private let onCellEdit: ((AcmeTableCellEdit) -> Void)?
    private let editCellLabel: String?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    @State private var internalExpandedRows: [String] = []
    @State private var internalFilters: [AcmeTableFilter] = []
    @State private var internalHiddenColumns: [String] = []
    @State private var showColumnPicker = false
    @State private var editingCell: EditingCell?
    @State private var draftValue = ""
    /// The width the table fills when it scrolls its rows itself, and nil when a page scrolls it.
    @State private var ownScrollWidth: CGFloat?

    /// The number of rows from which a table draws only those near the visible part.
    private static let windowedRowCount = 100
    /// How many rows are drawn or left out together.
    private static let rowsPerChunk = 20

    public init(
        label: String,
        columns: [TableColumn],
        rows: [TableRow],
        sort: TableSort? = nil,
        onSortChange: ((TableSort) -> Void)? = nil,
        empty: String? = nil,
        ascendingLabel: String? = nil,
        descendingLabel: String? = nil,
        stickyHeader: Bool = false,
        stickyFirstColumn: Bool = false,
        selectable: Bool = false,
        selectedRows: [String] = [],
        selectAllLabel: String? = nil,
        selectRowLabel: String? = nil,
        onSelectedRowsChange: (([String]) -> Void)? = nil,
        page: Int? = nil,
        pageSize: Int? = nil,
        totalRows: Int? = nil,
        onPageChange: ((Int) -> Void)? = nil,
        expandable: Bool = false,
        expandedRows: [String]? = nil,
        onExpandedRowsChange: (([String]) -> Void)? = nil,
        expandRowLabel: String? = nil,
        collapseRowLabel: String? = nil,
        filterable: Bool = false,
        filters: [AcmeTableFilter]? = nil,
        onFiltersChange: (([AcmeTableFilter]) -> Void)? = nil,
        filterColumnLabel: String? = nil,
        columnToggle: Bool = false,
        hiddenColumns: [String]? = nil,
        onHiddenColumnsChange: (([String]) -> Void)? = nil,
        columnsLabel: String? = nil,
        groupBy: String? = nil,
        editable: Bool = false,
        onCellEdit: ((AcmeTableCellEdit) -> Void)? = nil,
        editCellLabel: String? = nil
    ) {
        self.label = label
        self.columns = columns
        self.rows = rows
        self.sort = sort
        self.onSortChange = onSortChange
        self.empty = empty
        self.ascendingLabel = ascendingLabel
        self.descendingLabel = descendingLabel
        self.stickyHeader = stickyHeader
        self.stickyFirstColumn = stickyFirstColumn
        self.selectable = selectable
        self.selectedRows = selectedRows
        self.selectAllLabel = selectAllLabel
        self.selectRowLabel = selectRowLabel
        self.onSelectedRowsChange = onSelectedRowsChange
        self.page = page
        self.pageSize = pageSize
        self.totalRows = totalRows
        self.onPageChange = onPageChange
        self.expandable = expandable
        self.expandedRows = expandedRows
        self.onExpandedRowsChange = onExpandedRowsChange
        self.expandRowLabel = expandRowLabel
        self.collapseRowLabel = collapseRowLabel
        self.filterable = filterable
        self.filters = filters
        self.onFiltersChange = onFiltersChange
        self.filterColumnLabel = filterColumnLabel
        self.columnToggle = columnToggle
        self.hiddenColumns = hiddenColumns
        self.onHiddenColumnsChange = onHiddenColumnsChange
        self.columnsLabel = columnsLabel
        self.groupBy = groupBy
        self.editable = editable
        self.onCellEdit = onCellEdit
        self.editCellLabel = editCellLabel
    }

    private func toggleSort(for column: TableColumn) {
        guard column.sortable, let onSortChange else { return }
        if sort?.column == column.key {
            let next: SortDirection = sort?.direction == .ascending ? .descending : .ascending
            onSortChange(TableSort(column: column.key, direction: next))
        } else {
            onSortChange(TableSort(column: column.key, direction: .ascending))
        }
    }

    private func toggleExpanded(rowId: String, current: [String]) {
        var next = current
        if let idx = next.firstIndex(of: rowId) {
            next.remove(at: idx)
        } else {
            next.append(rowId)
        }
        if expandedRows == nil {
            internalExpandedRows = next
        }
        onExpandedRowsChange?(next)
    }

    private func updateFilter(columnKey: String, value: String, current: [AcmeTableFilter]) {
        var next = current.filter { $0.column != columnKey }
        if !value.isEmpty {
            next.append(AcmeTableFilter(column: columnKey, value: value))
        }
        if filters == nil {
            internalFilters = next
        }
        onFiltersChange?(next)
    }

    private func toggleHiddenColumn(columnKey: String, current: [String]) {
        var next = current
        if let idx = next.firstIndex(of: columnKey) {
            next.remove(at: idx)
        } else {
            next.append(columnKey)
        }
        if hiddenColumns == nil {
            internalHiddenColumns = next
        }
        onHiddenColumnsChange?(next)
    }

    private func commitEdit(rowId: String, columnKey: String) {
        onCellEdit?(AcmeTableCellEdit(rowId: rowId, column: columnKey, value: draftValue))
        editingCell = nil
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)
        let activeExpanded = expandedRows ?? internalExpandedRows
        let expandedSet = Set(activeExpanded)
        let activeFilters = filters ?? internalFilters
        let activeHidden = hiddenColumns ?? internalHiddenColumns
        let hiddenSet = Set(activeHidden)
        let visibleColumns = columns.filter { !hiddenSet.contains($0.key) }
        let hideableColumns = columns.filter(\.hideable)
        let toggleableColumns = hideableColumns.isEmpty ? columns : hideableColumns
        let hasFilterRow = visibleColumns.contains { filterable || $0.filterable }

        let filteredRows: [TableRow] = {
            guard hasFilterRow, !activeFilters.isEmpty else { return rows }
            return rows.filter { row in
                activeFilters.allSatisfy { filter in
                    guard !filter.value.isEmpty else { return true }
                    let cellValue = row.cells[filter.column] ?? ""
                    return cellValue.localizedCaseInsensitiveContains(filter.value)
                }
            }
        }()

        let selectedSet = Set(selectedRows)
        let total = totalRows ?? filteredRows.count
        let pageCount = (pageSize ?? 0) > 0 ? (total + pageSize! - 1) / pageSize! : 0
        let currentPage = page ?? 1
        let visibleRows: [TableRow] = {
            guard let pageSize, pageSize > 0, filteredRows.count > pageSize else { return filteredRows }
            let start = max(0, (currentPage - 1) * pageSize)
            if start >= filteredRows.count { return [] }
            return Array(filteredRows[start..<min(filteredRows.count, start + pageSize)])
        }()
        let allSelected = selectable && !visibleRows.isEmpty && visibleRows.allSatisfy { selectedSet.contains($0.id) }
        let someSelected = selectable && !allSelected && visibleRows.contains { selectedSet.contains($0.id) }

        let items: [TableItem] = {
            guard let groupBy, !groupBy.isEmpty else { return visibleRows.map(TableItem.row) }
            var order: [String] = []
            var buckets: [String: [TableRow]] = [:]
            for row in visibleRows {
                let groupKey = row.cells[groupBy] ?? ""
                if buckets[groupKey] == nil {
                    order.append(groupKey)
                    buckets[groupKey] = []
                }
                buckets[groupKey]?.append(row)
            }
            return order.flatMap { key in
                let rows = buckets[key] ?? []
                return [TableItem.group(key: key, count: rows.count)] + rows.map(TableItem.row)
            }
        }()
        let windowed = visibleRows.count >= Self.windowedRowCount
        // A short table is one chunk, so that its rows keep their identity when they are sorted.
        let chunkSize = windowed ? Self.rowsPerChunk : max(1, items.count)

        VStack(alignment: .trailing, spacing: theme.space.s3) {
            if columnToggle && !toggleableColumns.isEmpty {
                HStack {
                    Spacer(minLength: 0)
                    SwiftUI.Button {
                        showColumnPicker.toggle()
                    } label: {
                        HStack(spacing: theme.space.s1_5) {
                            AcmeIcon(.listFilter, size: .xs, color: c.tableHeaderText)
                            AcmeText(
                                columnsLabel ?? labels.columns,
                                variant: .label,
                                tone: .inherit,
                                color: c.tableHeaderText
                            )
                        }
                        .padding(.horizontal, theme.space.s3)
                        .padding(.vertical, theme.space.s1_5)
                        .background(
                            RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
                                .fill(c.tableHeaderBackground)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
                                .strokeBorder(c.tableBorder, lineWidth: theme.border.widthThin)
                        )
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(columnsLabel ?? labels.columns)
                    .popover(isPresented: $showColumnPicker) {
                        VStack(alignment: .leading, spacing: theme.space.s2) {
                            ForEach(toggleableColumns) { column in
                                AcmeCheckbox(
                                    column.title,
                                    checked: Binding(
                                        get: { !hiddenSet.contains(column.key) },
                                        set: { _ in
                                            toggleHiddenColumn(columnKey: column.key, current: activeHidden)
                                        }
                                    )
                                )
                            }
                        }
                        .padding(theme.space.s4)
                    }
                }
            }

            ScrollView(
                ownScrollWidth == nil ? .horizontal : [.horizontal, .vertical],
                showsIndicators: true
            ) {
                VStack(spacing: 0) {
                    HStack(spacing: 0) {
                        if expandable {
                            Color.clear
                                .frame(width: theme.sizes.targetMin, height: theme.sizes.targetMin)
                        }
                        if selectable {
                            AcmeCheckbox(
                                "",
                                checked: Binding(
                                    get: { allSelected },
                                    set: { checked in
                                        guard let onSelectedRowsChange else { return }
                                        if checked {
                                            var next = selectedRows
                                            for r in visibleRows where !selectedSet.contains(r.id) {
                                                next.append(r.id)
                                            }
                                            onSelectedRowsChange(next)
                                        } else {
                                            let visibleIds = Set(visibleRows.map(\.id))
                                            onSelectedRowsChange(selectedRows.filter { !visibleIds.contains($0) })
                                        }
                                    }
                                ),
                                indeterminate: someSelected
                            )
                            .accessibilityLabel(selectAllLabel ?? labels.selectAll)
                            .padding(.leading, theme.space.s3)
                        }
                        ForEach(visibleColumns) { column in
                            let isSorted = sort?.column == column.key
                            let direction = isSorted ? sort?.direction : nil
                            let sortValue: String = switch direction {
                            case .ascending: ascendingLabel ?? labels.sortedAscending
                            case .descending: descendingLabel ?? labels.sortedDescending
                            case nil: ""
                            }

                            Group {
                                if column.sortable && onSortChange != nil {
                                    SwiftUI.Button {
                                        toggleSort(for: column)
                                    } label: {
                                        headerCell(column: column, direction: direction, colors: c)
                                    }
                                    .buttonStyle(.plain)
                                    .accessibilityLabel(column.title)
                                    .accessibilityValue(sortValue)
                                    .accessibilityAddTraits(.isHeader)
                                } else {
                                    headerCell(column: column, direction: direction, colors: c)
                                        .accessibilityAddTraits(.isHeader)
                                }
                            }
                            .frame(minWidth: column.minWidth, alignment: column.numeric ? .trailing : .leading)
                        }
                    }
                    .background(c.tableHeaderBackground)

                    if hasFilterRow {
                        filterRow(
                            visibleColumns: visibleColumns,
                            activeFilters: activeFilters,
                            colors: c
                        )
                    }

                    Rectangle()
                        .fill(c.tableBorder)
                        .frame(height: theme.border.widthThin)

                    if visibleRows.isEmpty {
                        AcmeText(
                            empty ?? labels.noMatches,
                            variant: .detail,
                            tone: .secondary,
                            alignment: .center
                        )
                        .padding(theme.space.s6)
                        .frame(maxWidth: .infinity)
                    } else {
                        VStack(spacing: 0) {
                            ForEach(Array(stride(from: 0, to: items.count, by: chunkSize)), id: \.self) { start in
                                let end = min(start + chunkSize, items.count)
                                let chunk = items[start..<end]
                                TableChunk(
                                    layout: TableChunkLayout(
                                        items: chunk.map(\.id),
                                        expanded: activeExpanded.isEmpty ? [] : chunk.compactMap { item in
                                            guard case .row(let row) = item, expandedSet.contains(row.id)
                                            else { return nil }
                                            return row.id
                                        },
                                        columns: visibleColumns.map(\.key),
                                        dynamicTypeSize: dynamicTypeSize,
                                        density: theme.density
                                    ),
                                    windowed: windowed,
                                    startsNear: start == 0,
                                    // The field being edited would lose its focus with its row.
                                    pinned: editingCell.map { cell in
                                        chunk.contains { $0.id == .row(cell.rowId) }
                                    } ?? false
                                ) {
                                    ForEach(Array(chunk.enumerated()), id: \.element.id) { offset, item in
                                        switch item {
                                        case .group(let key, let count):
                                            groupHeader(key: key, count: count, colors: c)
                                        case .row(let row):
                                            dataRow(
                                                row,
                                                visibleColumns: visibleColumns,
                                                activeExpanded: activeExpanded,
                                                isExpanded: expandable && expandedSet.contains(row.id),
                                                isSelected: selectedSet.contains(row.id),
                                                colors: c
                                            )
                                        }
                                        if start + offset < items.count - 1 {
                                            rowDivider(colors: c)
                                        }
                                    }
                                } placeholderRow: {
                                    dataRow(
                                        visibleRows[0],
                                        visibleColumns: visibleColumns,
                                        activeExpanded: [],
                                        isExpanded: false,
                                        isSelected: false,
                                        colors: c
                                    )
                                    rowDivider(colors: c)
                                }
                            }
                        }
                    }
                }
                // A scroll view of both axes centers content narrower than itself, where one of
                // the horizontal axis starts it at the leading edge.
                .fixedSize()
                .frame(minWidth: ownScrollWidth, alignment: .leading)
            }
            .scrollBounceBehavior(.basedOnSize, axes: .vertical)
            .fittedHeight()
            .onGeometryChange(for: CGFloat?.self) { proxy in
                proxy.bounds(of: .scrollView(axis: .vertical)) == nil ? proxy.size.width : nil
            } action: { ownScrollWidth = $0 }
            .background(shape.fill(c.tableBackground))
            .clipShape(shape)
            .overlay(shape.strokeBorder(c.tableBorder, lineWidth: theme.border.widthThin))
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)

            if pageCount > 1, let onPageChange {
                AcmePagination(
                    count: pageCount,
                    value: Binding(
                        get: { currentPage },
                        set: { onPageChange($0) }
                    )
                )
            }
        }
    }

    @ViewBuilder
    private func filterRow(
        visibleColumns: [TableColumn],
        activeFilters: [AcmeTableFilter],
        colors c: ColorTokens
    ) -> some View {
        let placeholder = filterColumnLabel ?? labels.filterColumn
        let detailFont = Font.system(
            size: theme.typography.detail.fontSize,
            weight: theme.typography.detail.weight
        )

        Rectangle()
            .fill(c.tableBorder)
            .frame(height: theme.border.widthThin)

        HStack(spacing: 0) {
            if expandable {
                Color.clear.frame(width: theme.sizes.targetMin, height: 1)
            }
            if selectable {
                Color.clear.frame(width: theme.sizes.checkbox + theme.space.s3, height: 1)
            }
            ForEach(visibleColumns) { column in
                Group {
                    if filterable || column.filterable {
                        let currentQuery = activeFilters.first(where: { $0.column == column.key })?.value ?? ""
                        let filterLabel = "\(placeholder): \(column.title)"
                        SwiftUI.TextField(
                            placeholder,
                            text: Binding(
                                get: { currentQuery },
                                set: { newValue in
                                    updateFilter(
                                        columnKey: column.key,
                                        value: newValue,
                                        current: activeFilters
                                    )
                                }
                            )
                        )
                        .textFieldStyle(.plain)
                        .font(detailFont)
                        .foregroundStyle(c.tableText)
                        .padding(.horizontal, theme.space.s2)
                        .padding(.vertical, theme.space.s1_5)
                        .background(
                            RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                                .fill(c.tableBackground)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                                .strokeBorder(c.tableBorder, lineWidth: theme.border.widthThin)
                        )
                        .accessibilityLabel(filterLabel)
                        .padding(.horizontal, theme.space.s2)
                        .padding(.vertical, theme.space.s1_5)
                    } else {
                        Color.clear.frame(height: 1)
                    }
                }
                .frame(minWidth: column.minWidth, alignment: column.numeric ? .trailing : .leading)
            }
        }
        .background(c.tableHeaderBackground)
    }

    private func groupHeader(key: String, count: Int, colors c: ColorTokens) -> some View {
        HStack(spacing: theme.space.s2) {
            AcmeText(
                "\(key) (\(count))",
                variant: .label,
                tone: .inherit,
                color: c.tableHeaderText
            )
            Spacer(minLength: 0)
        }
        .padding(.horizontal, theme.space.s3)
        .padding(.vertical, theme.space.s2)
        .background(c.tableHeaderBackground)
        .accessibilityAddTraits(.isHeader)
    }

    private func rowDivider(colors c: ColorTokens) -> some View {
        Rectangle()
            .fill(c.tableBorder)
            .frame(height: theme.border.widthThin)
    }

    @ViewBuilder
    private func dataRow(
        _ row: TableRow,
        visibleColumns: [TableColumn],
        activeExpanded: [String],
        isExpanded: Bool,
        isSelected: Bool,
        colors c: ColorTokens
    ) -> some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                if expandable {
                    if row.details != nil {
                        SwiftUI.Button {
                            toggleExpanded(rowId: row.id, current: activeExpanded)
                        } label: {
                            AcmeIcon(
                                isExpanded ? .chevronDown : .chevronRight,
                                size: .xs,
                                color: c.tableHeaderText
                            )
                            .frame(
                                width: theme.sizes.targetMin,
                                height: theme.sizes.targetMin
                            )
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(
                            isExpanded
                                ? (collapseRowLabel ?? labels.collapseRow)
                                : (expandRowLabel ?? labels.expandRow)
                        )
                    } else {
                        Color.clear
                            .frame(width: theme.sizes.targetMin, height: theme.sizes.targetMin)
                    }
                }
                if selectable {
                    AcmeCheckbox(
                        "",
                        checked: Binding(
                            get: { isSelected },
                            set: { checked in
                                guard let onSelectedRowsChange else { return }
                                if checked {
                                    if !isSelected {
                                        onSelectedRowsChange(selectedRows + [row.id])
                                    }
                                } else {
                                    onSelectedRowsChange(selectedRows.filter { $0 != row.id })
                                }
                            }
                        )
                    )
                    .accessibilityLabel(
                        (selectRowLabel ?? labels.selectRow)
                            .replacingOccurrences(of: "{row}", with: row.id)
                    )
                    .padding(.leading, theme.space.s3)
                }
                ForEach(visibleColumns) { column in
                    dataCell(row: row, column: column, colors: c)
                }
            }

            if isExpanded, let details = row.details {
                HStack {
                    AcmeText(
                        details,
                        variant: .detail,
                        tone: .secondary,
                        alignment: .leading
                    )
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, theme.space.s4)
                .padding(.vertical, theme.space.s3)
                .background(c.tableHeaderBackground)
            }
        }
    }

    @ViewBuilder
    private func dataCell(
        row: TableRow,
        column: TableColumn,
        colors c: ColorTokens
    ) -> some View {
        let text = row.cells[column.key] ?? ""
        let canEdit = editable || column.editable
        let isEditing = canEdit && editingCell == EditingCell(rowId: row.id, column: column.key)
        let bodyFont = Font.system(
            size: theme.typography.body.fontSize,
            weight: theme.typography.body.weight
        )

        if isEditing {
            SwiftUI.TextField(
                editCellLabel ?? labels.editCell,
                text: $draftValue
            )
            .textFieldStyle(.plain)
            .font(bodyFont)
            .foregroundStyle(c.tableText)
            .multilineTextAlignment(column.numeric ? .trailing : .leading)
            .padding(.horizontal, theme.space.s2)
            .padding(.vertical, theme.space.s1_5)
            .background(
                RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                    .fill(c.tableBackground)
            )
            .overlay(
                RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                    .strokeBorder(c.accentDefault, lineWidth: theme.border.widthThin)
            )
            .onSubmit {
                commitEdit(rowId: row.id, columnKey: column.key)
            }
            .accessibilityLabel("\(editCellLabel ?? labels.editCell): \(column.title)")
            .padding(.horizontal, theme.space.s2)
            .padding(.vertical, theme.space.s2)
            .frame(minWidth: column.minWidth, alignment: column.numeric ? .trailing : .leading)
        } else if canEdit {
            SwiftUI.Button {
                draftValue = text
                editingCell = EditingCell(rowId: row.id, column: column.key)
            } label: {
                AcmeText(
                    text,
                    variant: .body,
                    tone: .inherit,
                    color: c.tableText,
                    alignment: column.numeric ? .trailing : .leading,
                    lineLimit: 1
                )
                .padding(.horizontal, theme.space.s3)
                .padding(.vertical, theme.space.s3)
                .frame(minWidth: column.minWidth, alignment: column.numeric ? .trailing : .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(editCellLabel ?? labels.editCell): \(column.title)")
            .accessibilityValue(text)
        } else {
            AcmeText(
                text,
                variant: .body,
                tone: .inherit,
                color: c.tableText,
                alignment: column.numeric ? .trailing : .leading,
                lineLimit: 1
            )
            .padding(.horizontal, theme.space.s3)
            .padding(.vertical, theme.space.s3)
            .frame(minWidth: column.minWidth, alignment: column.numeric ? .trailing : .leading)
        }
    }

    private func headerCell(
        column: TableColumn,
        direction: SortDirection?,
        colors c: ColorTokens
    ) -> some View {
        HStack(spacing: theme.space.s1) {
            if column.numeric { Spacer(minLength: 0) }
            AcmeText(
                column.title,
                variant: .label,
                tone: .inherit,
                color: c.tableHeaderText,
                lineLimit: 1
            )
            if column.sortable {
                let icon: IconName = switch direction {
                case .ascending: .arrowUp
                case .descending: .arrowDown
                case nil: .arrowUpDown
                }
                AcmeIcon(icon, size: .xs, color: c.tableHeaderText)
            }
            if !column.numeric { Spacer(minLength: 0) }
        }
        .padding(.horizontal, theme.space.s3)
        .padding(.vertical, theme.space.s2_5)
        .frame(minHeight: theme.sizes.targetMin)
        .contentShape(Rectangle())
    }
}

/// What the height of a chunk of rows depends on, besides the text in them, which stays on a line.
private struct TableChunkLayout: Equatable {
    let items: [TableItem.ID]
    let expanded: [String]
    let columns: [String]
    let dynamicTypeSize: DynamicTypeSize
    let density: Density
}

/// Neighboring rows of a table, drawn while they are near the visible part and replaced by the
/// room they take while they are not.
///
/// A `LazyVStack` would not do: it looks no further than the closest scroll view, which here is
/// the table's horizontal one. In a scrolling page that is as tall as all the rows, so it finds
/// every row visible and makes them all.
private struct TableChunk<Rows: View, PlaceholderRow: View>: View {
    let layout: TableChunkLayout
    let windowed: Bool
    let pinned: Bool
    let rows: () -> Rows
    let placeholderRow: () -> PlaceholderRow

    @State private var isNear: Bool
    @State private var measured: (layout: TableChunkLayout, size: CGSize)?

    init(
        layout: TableChunkLayout,
        windowed: Bool,
        startsNear: Bool,
        pinned: Bool,
        @ViewBuilder rows: @escaping () -> Rows,
        @ViewBuilder placeholderRow: @escaping () -> PlaceholderRow
    ) {
        self.layout = layout
        self.windowed = windowed
        self.pinned = pinned
        self.rows = rows
        self.placeholderRow = placeholderRow
        self._isNear = State(initialValue: startsNear)
    }

    var body: some View {
        if windowed {
            VStack(spacing: 0) {
                if isNear || pinned {
                    VStack(spacing: 0) { rows() }
                        .onGeometryChange(for: CGSize.self) { $0.size } action: {
                            measured = (layout, $0)
                        }
                        // Rows that change places leave the size as it was, which reports nothing.
                        .onChange(of: layout) { _, next in measured?.layout = next }
                } else if let measured, measured.layout == layout {
                    Color.clear.frame(width: measured.size.width, height: measured.size.height)
                } else {
                    RepeatedHeightLayout(count: layout.items.count) {
                        VStack(spacing: 0) { placeholderRow() }.hidden()
                    }
                }
            }
            .onGeometryChange(for: Bool.self) { proxy in
                // Nil only until the table has found out that it has to scroll its rows itself.
                guard let visible = proxy.bounds(of: .scrollView(axis: .vertical)) else {
                    return false
                }
                let margin = visible.height / 2
                return visible.minY - margin < proxy.size.height && visible.maxY + margin > 0
            } action: { isNear = $0 }
        } else {
            VStack(spacing: 0) { rows() }
        }
    }
}

/// Takes the height of `count` rows like the one it holds.
private struct RepeatedHeightLayout: Layout {
    let count: Int

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let row = subviews.first?.sizeThatFits(.unspecified) else { return .zero }
        return CGSize(width: row.width, height: row.height * CGFloat(count))
    }

    func placeSubviews(
        in bounds: CGRect,
        proposal: ProposedViewSize,
        subviews: Subviews,
        cache: inout ()
    ) {
        subviews.first?.place(at: bounds.origin, proposal: .unspecified)
    }
}
