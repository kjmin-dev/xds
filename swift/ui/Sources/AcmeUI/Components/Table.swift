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
        descendingLabel: String? = nil
    ) {
        self.label = label
        self.columns = columns
        self.rows = rows
        self.sort = sort
        self.onSortChange = onSortChange
        self.empty = empty
        self.ascendingLabel = ascendingLabel
        self.descendingLabel = descendingLabel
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

        ScrollView(.horizontal, showsIndicators: true) {
            VStack(spacing: 0) {
                HStack(spacing: 0) {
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

                if rows.isEmpty {
                    AcmeText(
                        empty ?? labels.noMatches,
                        variant: .detail,
                        tone: .secondary,
                        alignment: .center
                    )
                    .padding(theme.space.s6)
                    .frame(maxWidth: .infinity)
                } else {
                    ForEach(Array(rows.enumerated()), id: \.element.id) { index, row in
                        HStack(spacing: 0) {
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
                        if index < rows.count - 1 {
                            Rectangle()
                                .fill(c.tableBorder)
                                .frame(height: theme.border.widthThin)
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
