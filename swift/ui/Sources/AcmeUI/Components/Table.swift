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

/// Horizontally scrollable data table with sortable headers, selection, pagination,
/// expandable rows, per-column filtering, column visibility toggle, row grouping,
/// and inline cell editing.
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

    @State private var internalExpandedRows: [String] = []
    @State private var internalFilters: [AcmeTableFilter] = []
    @State private var internalHiddenColumns: [String] = []
    @State private var showColumnPicker = false
    @State private var editingCell: EditingCell?
    @State private var draftValue = ""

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

        let groupedRows: [(key: String?, rows: [TableRow])] = {
            guard let groupBy, !groupBy.isEmpty else {
                return [(key: nil, rows: visibleRows)]
            }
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
            return order.map { (key: $0, rows: buckets[$0] ?? []) }
        }()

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

            ScrollView(.horizontal, showsIndicators: true) {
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
                        LazyVStack(spacing: 0) {
                            ForEach(Array(groupedRows.enumerated()), id: \.offset) { groupIndex, group in
                                if let groupKey = group.key {
                                    HStack(spacing: theme.space.s2) {
                                        AcmeText(
                                            "\(groupKey) (\(group.rows.count))",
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

                                    Rectangle()
                                        .fill(c.tableBorder)
                                        .frame(height: theme.border.widthThin)
                                }

                                ForEach(Array(group.rows.enumerated()), id: \.element.id) { index, row in
                                    let isExpanded = expandable && expandedSet.contains(row.id)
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
                                                        get: { selectedSet.contains(row.id) },
                                                        set: { checked in
                                                            guard let onSelectedRowsChange else { return }
                                                            if checked {
                                                                if !selectedSet.contains(row.id) {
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

                                    let isLastRowInGroup = index == group.rows.count - 1
                                    let isLastGroup = groupIndex == groupedRows.count - 1
                                    if !(isLastRowInGroup && isLastGroup) {
                                        Rectangle()
                                            .fill(c.tableBorder)
                                            .frame(height: theme.border.widthThin)
                                    }
                                }
                            }
                        }
                    }
                }
            }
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
