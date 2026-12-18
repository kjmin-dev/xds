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

public struct TableColumn: Sendable, Equatable, Hashable, Identifiable {
    public let key: String
    public let title: String
    public let sortable: Bool
    public let numeric: Bool
    public let minWidth: CGFloat

    public var id: String { key }

    public init(
        key: String,
        title: String,
        sortable: Bool = false,
        numeric: Bool = false,
        minWidth: CGFloat = 110
    ) {
        self.key = key
        self.title = title
        self.sortable = sortable
        self.numeric = numeric
        self.minWidth = minWidth
    }
}

public struct TableRow: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let cells: [String: String]

    public init(id: String, cells: [String: String]) {
        self.id = id
        self.cells = cells
    }
}

/// Horizontally scrollable data table with sortable headers and localized sort announcements.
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

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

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
        onPageChange: ((Int) -> Void)? = nil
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

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)
        let selectedSet = Set(selectedRows)
        let total = totalRows ?? rows.count
        let pageCount = (pageSize ?? 0) > 0 ? (total + pageSize! - 1) / pageSize! : 0
        let currentPage = page ?? 1
        let visibleRows: [TableRow] = {
            guard let pageSize, pageSize > 0, rows.count > pageSize else { return rows }
            let start = max(0, (currentPage - 1) * pageSize)
            if start >= rows.count { return [] }
            return Array(rows[start..<min(rows.count, start + pageSize)])
        }()
        let allSelected = selectable && !visibleRows.isEmpty && visibleRows.allSatisfy { selectedSet.contains($0.id) }
        let someSelected = selectable && !allSelected && visibleRows.contains { selectedSet.contains($0.id) }

        VStack(alignment: .trailing, spacing: theme.space.s3) {
            ScrollView(.horizontal, showsIndicators: true) {
                VStack(spacing: 0) {
                    HStack(spacing: 0) {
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
                        ForEach(columns) { column in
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
                            ForEach(Array(visibleRows.enumerated()), id: \.element.id) { index, row in
                                HStack(spacing: 0) {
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
                                    ForEach(columns) { column in
                                        AcmeText(
                                            row.cells[column.key] ?? "",
                                            variant: .body,
                                            tone: .inherit,
                                            color: c.tableText,
                                            alignment: column.numeric ? .trailing : .leading,
                                            lineLimit: 1
                                        )
                                        .padding(.horizontal, theme.space.s3)
                                        .padding(.vertical, theme.space.s3)
                                        .frame(
                                            minWidth: column.minWidth,
                                            alignment: column.numeric ? .trailing : .leading
                                        )
                                    }
                                }
                                if index < visibleRows.count - 1 {
                                    Rectangle()
                                        .fill(c.tableBorder)
                                        .frame(height: theme.border.widthThin)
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
