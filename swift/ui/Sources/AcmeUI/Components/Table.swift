import SwiftUI
import UIKit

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

/// A cell of a `custom` column, for the app to draw: which one it is, and its text in the row.
public struct AcmeTableCell: Sendable, Equatable, Hashable {
    public let rowId: String
    public let column: String
    public let value: String

    public init(rowId: String, column: String, value: String) {
        self.rowId = rowId
        self.column = column
        self.value = value
    }
}

public typealias TableCell = AcmeTableCell

public struct TableColumn: Sendable, Equatable, Hashable, Identifiable {
    public let key: String
    public let title: String
    public let sortable: Bool
    public let numeric: Bool
    public let minWidth: CGFloat
    /// Whether the column has a filter. Nil takes the table's `filterable`.
    public let filterable: Bool?
    /// Whether its cells can be edited. Nil takes the table's `editable`.
    public let editable: Bool?
    /// False for a column that cannot be hidden through the table's `columnToggle`.
    public let hideable: Bool?
    /// The app draws its cells, through the table's `renderCell`. The rows still give their text,
    /// which the table filters and names a row by. The table does not edit such a cell.
    public let custom: Bool

    public var id: String { key }

    public init(
        key: String,
        title: String,
        sortable: Bool = false,
        numeric: Bool = false,
        minWidth: CGFloat = 110,
        filterable: Bool? = nil,
        editable: Bool? = nil,
        hideable: Bool? = nil,
        custom: Bool = false
    ) {
        self.key = key
        self.title = title
        self.sortable = sortable
        self.numeric = numeric
        self.minWidth = minWidth
        self.filterable = filterable
        self.editable = editable
        self.hideable = hideable
        self.custom = custom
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

/// A row that a finger presses anywhere but on a control in it, which takes the touch before the
/// row does. It is no button: one would hold the controls of its cells apart from VoiceOver.
struct PressedRow<Content: View>: View {
    let action: (() -> Void)?
    @ViewBuilder let content: (_ pressed: Bool) -> Content

    @State private var pressed = false

    var body: some View {
        if let action {
            content(pressed)
                .contentShape(Rectangle())
                .onTapGesture(perform: action)
                // It never ends as a long press: it only tells of the finger that is down.
                .onLongPressGesture(minimumDuration: .infinity, perform: {}) { pressed = $0 }
        } else {
            content(false)
        }
    }
}

extension View {
    /// Makes a cell the button of its row for VoiceOver, which cannot press the row itself.
    func pressesRow(_ action: @escaping () -> Void) -> some View {
        accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isButton)
            .accessibilityAction(.default, action)
    }
}

/// The cell of a table that is open for editing, one at a time, and the text typed in it. Its
/// text is handed over once, however many ways the field is left by.
struct TableCellEditor: Equatable {
    struct Cell: Hashable {
        let rowId: String
        let column: String
    }

    private(set) var cell: Cell?
    var draft = ""

    /// Opens a cell, and gives the edit of the one that was open.
    mutating func open(_ next: Cell, text: String) -> AcmeTableCellEdit? {
        let edit = cell.flatMap { commit($0) }
        cell = next
        draft = text
        return edit
    }

    /// Closes a cell and gives its edit, or nil where it is not open anymore: Return is followed
    /// by the loss of the focus, and the next cell can be open before this one's field has lost it.
    mutating func commit(_ left: Cell) -> AcmeTableCellEdit? {
        guard cell == left else { return nil }
        cell = nil
        return AcmeTableCellEdit(rowId: left.rowId, column: left.column, value: draft)
    }

    /// Closes the open cell and leaves it as it was.
    mutating func cancel() {
        cell = nil
    }
}

/// The orders the columns of a table go through, by key. A hidden one keeps its place, and the
/// others change theirs among themselves.
struct TableColumnOrder {
    /// All columns in the order a person gave them, those it does not name after the rest.
    let columns: [TableColumn]
    let hidden: Set<String>

    init(_ columns: [TableColumn], hidden: [String], order: [String]) {
        let places = Dictionary(zip(order, order.indices), uniquingKeysWith: { $1 })
        let place = { (index: Int) in places[columns[index].key] ?? order.count }
        // Those of one place, which are the columns without one, stay as they were.
        self.columns = columns.indices
            .sorted { (place($0), $0) < (place($1), $1) }
            .map { columns[$0] }
        self.hidden = Set(hidden)
    }

    var visible: [TableColumn] { columns.filter { !hidden.contains($0.key) } }

    /// The keys of all columns once the visible one at the place `from` has moved to `to`.
    func moving(from: Int, to: Int) -> [String] {
        var moved = visible.map(\.key)
        moved.insert(moved.remove(at: from), at: to)
        var next = moved.makeIterator()
        return columns.map { hidden.contains($0.key) ? $0.key : next.next() ?? $0.key }
    }

    /// Where a header lies along its row, from the leading edge of what the table shows.
    struct Span: Equatable {
        var start: CGFloat
        var size: CGFloat
    }

    /// Where the headers of these widths lie. `leading` is the width of the cells before them, and
    /// `scrolled` how far the table is scrolled from its leading edge, where a `pinned` first
    /// column stays.
    static func spans(
        of widths: [CGFloat], leading: CGFloat, scrolled: CGFloat, pinned: Bool
    ) -> [Span] {
        var next = leading
        return widths.enumerated().map { index, size in
            defer { next += size }
            return Span(start: pinned && index == 0 ? next : next - scrolled, size: size)
        }
    }

    /// The place a column has once its header is let go with the finger at `at`: after each of the
    /// others whose middle the finger is past.
    static func dropPlace(among headers: [Span], from: Int, at: CGFloat) -> Int {
        headers.enumerated().filter { index, header in
            index != from && at > header.start + header.size / 2
        }.count
    }
}

/// What a finger drags a column by. VoiceOver has it as a slider over the places of the columns.
struct TableColumnGrip: View {
    let label: String
    let color: Color
    /// The place of the column among the `count` that are shown, from 0.
    let place: Int
    let count: Int
    let takes: (UIView, CGPoint) -> Bool
    let onBegin: (UIView) -> Void
    let onDrag: (PanRegion.Drag) -> Void
    let onEnd: (_ moves: Bool) -> Void
    let onStep: (_ to: Int) -> Void

    @Environment(\.acmeTheme) private var theme

    var body: some View {
        AcmeIcon(.gripVertical, size: .xs, color: color)
            // It starts where the padding before the text would.
            .frame(width: theme.space.s8)
            .frame(minHeight: theme.sizes.targetMin, maxHeight: .infinity)
            .background(
                PanRegion(
                    direction: .any,
                    takes: takes,
                    onBegin: onBegin,
                    onChange: onDrag,
                    onEnd: { onEnd($0 != nil) }
                )
            )
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(label)
            .accessibilityValue("\(place + 1) / \(count)")
            .accessibilityAdjustableAction { direction in
                let to = direction == .increment ? place + 1 : place - 1
                if (0..<count).contains(to) { onStep(to) }
            }
    }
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
/// expandable rows, per-column filtering, column visibility toggle and order, row grouping,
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
    private let reorderableColumns: Bool
    private let columnOrder: [String]?
    private let onColumnOrderChange: (([String]) -> Void)?
    private let moveColumnLabel: String?
    private let groupBy: String?
    private let editable: Bool
    private let onCellEdit: ((AcmeTableCellEdit) -> Void)?
    private let editCellLabel: String?
    private let onRowPress: ((String) -> Void)?
    private let renderCell: (AcmeTableCell) -> AnyView

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.layoutDirection) private var layoutDirection

    /// A column in the hand.
    private struct HeldColumn {
        /// The columns shown as it was taken, by key, and its place among them.
        let columns: [String]
        let from: Int
        var to: Int
        /// What the columns scroll in, and where the finger is in the window.
        let strip: UIScrollView
        var finger: CGPoint?
    }

    @State private var internalExpandedRows: [String] = []
    @State private var internalFilters: [AcmeTableFilter] = []
    @State private var internalHiddenColumns: [String] = []
    @State private var internalColumnOrder: [String] = []
    @State private var heldColumn: HeldColumn?
    @State private var columnScroller = EdgeScroller(axis: .horizontal)
    /// The column whose grip VoiceOver moved it with, and stays on.
    @AccessibilityFocusState private var focusedGrip: String?
    @State private var ownPage = 1
    @State private var showColumnPicker = false
    @State private var editor = TableCellEditor()
    @FocusState private var focusedCell: TableCellEditor.Cell?
    /// The width the table fills when it scrolls its rows itself, and nil when a page scrolls it.
    @State private var ownScrollWidth: CGFloat?

    /// The width of the table, which its lines and fills go across where its columns end before it.
    @State private var tableWidth: CGFloat = 0

    /// The widest cell of each column drawn so far, by the column's key.
    @State private var cellWidths: [String: CGFloat] = [:]

    /// The number of rows from which a table draws only those near the visible part.
    private static let windowedRowCount = 100
    /// How many rows are drawn or left out together.
    private static let rowsPerChunk = 20

    /// - Parameters:
    ///   - reorderableColumns: Puts a grip in each header that a finger drags to move the column
    ///     among the others.
    ///   - columnOrder: The columns by key, in the order they are shown. One that it does not name
    ///     comes after those it does. Without it the table keeps the order itself.
    ///   - onColumnOrderChange: Gets the keys of all columns in their new order, once for each move.
    ///   - moveColumnLabel: Names the grips, before the title of their column.
    ///   - onRowPress: Makes each row one to press, and gets its id, unless the table edits every
    ///     column.
    ///   - renderCell: Draws the cells of each column that is `custom`. It may hold controls: a
    ///     press on one does not press the row. Give it by its name: Swift takes a closure after
    ///     the parentheses for the first of the table's events that is left out.
    public init<Cell: View>(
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
        reorderableColumns: Bool = false,
        columnOrder: [String]? = nil,
        onColumnOrderChange: (([String]) -> Void)? = nil,
        moveColumnLabel: String? = nil,
        groupBy: String? = nil,
        editable: Bool = false,
        onCellEdit: ((AcmeTableCellEdit) -> Void)? = nil,
        editCellLabel: String? = nil,
        onRowPress: ((String) -> Void)? = nil,
        @ViewBuilder renderCell: @escaping (AcmeTableCell) -> Cell = { AcmeText($0.value) }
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
        self.reorderableColumns = reorderableColumns
        self.columnOrder = columnOrder
        self.onColumnOrderChange = onColumnOrderChange
        self.moveColumnLabel = moveColumnLabel
        self.groupBy = groupBy
        self.editable = editable
        self.onCellEdit = onCellEdit
        self.editCellLabel = editCellLabel
        self.onRowPress = onRowPress
        self.renderCell = { AnyView(renderCell($0)) }
    }

    /// The selection after a press on the checkbox of a row.
    static func toggling(_ id: String, in selected: [String]) -> [String] {
        selected.contains(id) ? selected.filter { $0 != id } : selected + [id]
    }

    /// The selection after a press on the checkbox of all rows: with every row shown, or without
    /// them once they all are in it. What is selected on other pages stays.
    static func togglingAll(_ shown: [String], in selected: [String]) -> [String] {
        let known = Set(selected)
        let missing = shown.filter { !known.contains($0) }
        guard missing.isEmpty else { return selected + missing }
        let left = Set(shown)
        return selected.filter { !left.contains($0) }
    }

    /// The rows whose cells hold what is typed over their columns, compared as a Combobox's options
    /// are: in either case and without accents, so "jose" finds "José".
    nonisolated static func matching(_ rows: [TableRow], filters: [TableFilter]) -> [TableRow] {
        let fold = { (text: String) in
            text.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: .current)
        }
        let wanted = filters
            .map { (column: $0.column, text: fold($0.value.trimmingCharacters(in: .whitespacesAndNewlines))) }
            .filter { !$0.text.isEmpty }
        guard !wanted.isEmpty else { return rows }
        return rows.filter { row in
            wanted.allSatisfy { fold(row.cells[$0.column] ?? "").contains($0.text) }
        }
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

    private var order: TableColumnOrder {
        TableColumnOrder(
            columns, hidden: hiddenColumns ?? internalHiddenColumns, order: columnOrder ?? internalColumnOrder)
    }

    private func moveColumn(from: Int, to: Int) {
        let next = order.moving(from: from, to: to)
        if columnOrder == nil { internalColumnOrder = next }
        onColumnOrderChange?(next)
    }

    /// The width of the cells before the first column.
    private var leadingWidth: CGFloat {
        (expandable ? theme.sizes.targetMin : 0) + (selectable ? checkboxWidth : 0)
    }

    /// Where a point of the window is from the leading edge of what the table shows of its
    /// columns, and how far those are scrolled from it.
    private func place(of point: CGPoint, in strip: UIScrollView) -> (at: CGFloat, scrolled: CGFloat) {
        let frame = strip.convert(strip.bounds, to: nil)
        // UIKit counts from the left in any language.
        return layoutDirection == .leftToRight
            ? (point.x - frame.minX, strip.contentOffset.x)
            : (frame.maxX - point.x, strip.contentSize.width - strip.bounds.width - strip.contentOffset.x)
    }

    private static func strip(around view: UIView) -> UIScrollView? {
        var parent = view.superview
        while let found = parent {
            if let strip = found as? UIScrollView { return strip }
            parent = found.superview
        }
        return nil
    }

    /// Whether a touch on a grip is not on the first column, which stays over those that scroll.
    private func takes(_ grip: UIView, _ touch: CGPoint, of index: Int, among columns: [TableColumn]) -> Bool {
        guard stickyFirstColumn, index > 0, let first = columns.first, let strip = Self.strip(around: grip)
        else { return true }
        return place(of: touch, in: strip).at > leadingWidth + width(of: first)
    }

    private func liftColumn(_ index: Int, of columns: [TableColumn], by grip: UIView) {
        guard let strip = Self.strip(around: grip) else { return }
        AcmeHaptics.impactLight()
        heldColumn = HeldColumn(columns: columns.map(\.key), from: index, to: index, strip: strip)
        // The scroller would look for a scroll view further out.
        if strip.contentSize.width > strip.bounds.width {
            columnScroller.begin(around: grip) { _ in followFinger() }
        }
    }

    private func dragColumn(to drag: PanRegion.Drag) {
        heldColumn?.finger = drag.location
        followFinger()
        columnScroller.move(to: drag)
    }

    private func followFinger() {
        guard let held = heldColumn, let finger = held.finger else { return }
        let widths = order.visible.map { width(of: $0) }
        let (at, scrolled) = place(of: finger, in: held.strip)
        let spans = TableColumnOrder.spans(
            of: widths, leading: leadingWidth, scrolled: scrolled, pinned: stickyFirstColumn)
        let to = TableColumnOrder.dropPlace(among: spans, from: held.from, at: at)
        guard to != held.to else { return }
        AcmeHaptics.selection()
        heldColumn?.to = to
    }

    private func dropColumn(moves: Bool) {
        columnScroller.end()
        guard let held = heldColumn else { return }
        heldColumn = nil
        // The app may have changed the columns under the finger: the places it knows are of others.
        guard moves, held.to != held.from, held.columns == order.visible.map(\.key) else { return }
        moveColumn(from: held.from, to: held.to)
    }

    static func hasFilter(_ column: TableColumn, filterable: Bool) -> Bool {
        column.filterable ?? filterable
    }

    static func canEdit(_ column: TableColumn, editable: Bool) -> Bool {
        !column.custom && (column.editable ?? editable)
    }

    /// The column whose cells say to VoiceOver that their row can be pressed: the first the table
    /// does not edit, and one of text before one the app draws, which may hold a control of its
    /// own. Without such a column a row cannot be pressed.
    static func pressColumn(_ columns: [TableColumn], editable: Bool) -> String? {
        let free = columns.filter { !canEdit($0, editable: editable) }
        return (free.first { !$0.custom } ?? free.first)?.key
    }

    /// The columns that `columnToggle` lists.
    static func hideable(_ columns: [TableColumn]) -> [TableColumn] {
        columns.filter { $0.hideable != false }
    }

    private func handOver(_ edit: AcmeTableCellEdit?) {
        if let edit { onCellEdit?(edit) }
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)
        let activeExpanded = expandedRows ?? internalExpandedRows
        let expandedSet = Set(activeExpanded)
        let activeFilters = filters ?? internalFilters
        let activeHidden = hiddenColumns ?? internalHiddenColumns
        let hiddenSet = Set(activeHidden)
        let visibleColumns = order.visible
        let hideableColumns = Self.hideable(columns)
        let hasFilterRow = visibleColumns.contains { Self.hasFilter($0, filterable: filterable) }

        let filteredRows: [TableRow] = {
            guard hasFilterRow, !activeFilters.isEmpty else { return rows }
            return Self.matching(rows, filters: activeFilters)
        }()

        let selectedSet = Set(selectedRows)
        let total = totalRows ?? filteredRows.count
        let pageCount = (pageSize ?? 0) > 0 ? (total + pageSize! - 1) / pageSize! : 0
        let currentPage = max(1, min(max(1, pageCount), page ?? ownPage))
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
            if columnToggle && !hideableColumns.isEmpty {
                HStack {
                    Spacer(minLength: 0)
                    SwiftUI.Button {
                        showColumnPicker.toggle()
                    } label: {
                        HStack(spacing: theme.space.s1_5) {
                            AcmeIcon(.listFilter, size: .xs, color: c.tableHeaderText)
                            AcmeText.styled(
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
                            ForEach(hideableColumns) { column in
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
                VStack(alignment: .leading, spacing: 0) {
                    Color.clear.frame(width: tableWidth, height: 0)
                    VStack(alignment: .leading, spacing: 0) {
                        cellRow(visibleColumns, background: c.tableHeaderBackground) {
                            if expandable {
                                Color.clear
                                    .frame(width: theme.sizes.targetMin, height: theme.sizes.targetMin)
                            }
                            if selectable {
                                AcmeCheckbox(
                                    "",
                                    checked: Binding(
                                        get: { allSelected },
                                        set: { _ in
                                            onSelectedRowsChange?(
                                                Self.togglingAll(visibleRows.map(\.id), in: selectedRows))
                                        }
                                    ),
                                    indeterminate: someSelected
                                )
                                .accessibilityLabel(selectAllLabel ?? labels.selectAll)
                                .padding(.leading, theme.space.s3)
                                .frame(width: checkboxWidth, alignment: .leading)
                            }
                        } cell: { column in
                            if reorderableColumns {
                                movableHeader(column, among: visibleColumns, colors: c)
                            } else {
                                columnHeader(column, colors: c)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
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
                    }
                    .sticksToTop(stickyHeader)
                    // Over the rows that scroll under it.
                    .zIndex(1)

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
                        VStack(alignment: .leading, spacing: 0) {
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
                                    pinned: editor.cell.map { cell in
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
                .coordinateSpace(.named(TableSpace()))
                // A scroll view of both axes centers content narrower than itself, where one of
                // the horizontal axis starts it at the leading edge.
                .fixedSize()
                .frame(minWidth: ownScrollWidth, alignment: .leading)
            }
            .scrollBounceBehavior(.basedOnSize, axes: .vertical)
            // Every cell has another width in another size of text.
            .onChange(of: dynamicTypeSize) { cellWidths = [:] }
            // Of the table and not of the field, which is gone by then where another cell opened.
            .onChange(of: focusedCell) { left, _ in
                if let left { handOver(editor.commit(left)) }
            }
            .fittedHeight()
            .onGeometryChange(for: CGFloat?.self) { proxy in
                proxy.bounds(of: .scrollView(axis: .vertical)) == nil ? proxy.size.width : nil
            } action: { ownScrollWidth = $0 }
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { tableWidth = $0 }
            .background(shape.fill(c.tableBackground))
            .clipShape(shape)
            .overlay(shape.strokeBorder(c.tableBorder, lineWidth: theme.border.widthThin))
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)

            if pageCount > 1 {
                AcmePagination(
                    count: pageCount,
                    value: Binding(
                        get: { currentPage },
                        set: {
                            if page == nil { ownPage = $0 }
                            onPageChange?($0)
                        }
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

        cellRow(visibleColumns, background: c.tableHeaderBackground) {
            if expandable {
                Color.clear.frame(width: theme.sizes.targetMin, height: 1)
            }
            if selectable {
                Color.clear.frame(width: checkboxWidth, height: 1)
            }
        } cell: { column in
            Group {
                if Self.hasFilter(column, filterable: filterable) {
                    let currentQuery = activeFilters.first(where: { $0.column == column.key })?.value ?? ""
                    let filterLabel = "\(placeholder): \(column.title)"
                    // The words in it do not make the column wider as they are typed.
                    let field = SwiftUI.TextField(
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
                    .accessibilityLabel(filterLabel)

                    inColumn(
                        column,
                        SwiftUI.Text(placeholder)
                            .font(detailFont)
                            .lineLimit(1)
                            .padding(.horizontal, 2 * theme.space.s2)
                            .hidden()
                    )
                    .overlay { field.padding(.horizontal, 2 * theme.space.s2) }
                    .padding(.vertical, theme.space.s1_5)
                    .background {
                        let shape = RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                        shape.fill(c.tableBackground)
                            .overlay(shape.strokeBorder(c.tableBorder, lineWidth: theme.border.widthThin))
                            .padding(.horizontal, theme.space.s2)
                    }
                    .padding(.vertical, theme.space.s1_5)
                } else {
                    Color.clear.frame(width: width(of: column), height: 1)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(c.tableHeaderBackground)
    }

    private func width(of column: TableColumn) -> CGFloat {
        max(column.minWidth, cellWidths[column.key] ?? 0)
    }

    /// Gives a cell the width that its column has in the header and in every row. The rows are
    /// not laid out together, and most of a long table not at all, so the column grows with the
    /// cells as they are drawn. It does not shrink, or it would move under the reader's eyes.
    private func inColumn(_ column: TableColumn, _ cell: some View) -> some View {
        cell
            .fixedSize(horizontal: true, vertical: false)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width in
                if width > self.width(of: column) { cellWidths[column.key] = width }
            }
            .frame(width: width(of: column), alignment: column.numeric ? .trailing : .leading)
    }

    /// The room of a checkbox before the first column, the same in the header and in every row.
    private var checkboxWidth: CGFloat { theme.sizes.checkbox + 2 * theme.space.s3 }

    /// A row of cells. A sticky first column takes what comes before it along, which tells of the
    /// same row.
    @ViewBuilder
    private func cellRow<Leading: View, Cell: View>(
        _ columns: [TableColumn],
        background: Color,
        @ViewBuilder leading: () -> Leading,
        @ViewBuilder cell: @escaping (TableColumn) -> Cell
    ) -> some View {
        if stickyFirstColumn, let first = columns.first {
            HStack(spacing: 0) {
                HStack(spacing: 0) {
                    leading()
                    cell(first)
                }
                // As tall as the row, or the cells under it would show above and below.
                .frame(maxHeight: .infinity)
                .background(background)
                .sticksToLeading()
                .zIndex(1)
                ForEach(columns.dropFirst(), content: cell)
            }
            .fixedSize(horizontal: false, vertical: true)
        } else {
            HStack(spacing: 0) {
                leading()
                ForEach(columns, content: cell)
            }
        }
    }

    private func groupHeader(key: String, count: Int, colors c: ColorTokens) -> some View {
        HStack(spacing: theme.space.s2) {
            AcmeText.styled(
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
        let pressColumn = onRowPress == nil ? nil : Self.pressColumn(visibleColumns, editable: editable)
        VStack(alignment: .leading, spacing: 0) {
            PressedRow(action: pressColumn == nil ? nil : { onRowPress?(row.id) }) { pressed in
                cellRow(visibleColumns, background: pressed ? c.tableHeaderBackground : c.tableBackground) {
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
                                set: { _ in
                                    onSelectedRowsChange?(Self.toggling(row.id, in: selectedRows))
                                }
                            )
                        )
                        .accessibilityLabel(
                            (selectRowLabel ?? labels.selectRow)
                                .replacingOccurrences(of: "{row}", with: row.id)
                        )
                        .padding(.leading, theme.space.s3)
                        .frame(width: checkboxWidth, alignment: .leading)
                    }
                } cell: { column in
                    if column.key == pressColumn {
                        dataCell(row: row, column: column, colors: c)
                            .pressesRow { onRowPress?(row.id) }
                    } else {
                        dataCell(row: row, column: column, colors: c)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(pressed ? c.tableHeaderBackground : .clear)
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
        let canEdit = Self.canEdit(column, editable: editable)
        let cell = TableCellEditor.Cell(rowId: row.id, column: column.key)
        let isEditing = canEdit && editor.cell == cell
        let bodyFont = Font.system(
            size: theme.typography.body.fontSize,
            weight: theme.typography.body.weight
        )

        if isEditing {
            SwiftUI.TextField(
                editCellLabel ?? labels.editCell,
                text: $editor.draft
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
            .focused($focusedCell, equals: cell)
            .onAppear { focusedCell = cell }
            .onSubmit { handOver(editor.commit(cell)) }
            .onKeyPress(.escape) {
                editor.cancel()
                return .handled
            }
            .accessibilityLabel("\(editCellLabel ?? labels.editCell): \(column.title)")
            .padding(.horizontal, theme.space.s2)
            .padding(.vertical, theme.space.s2)
            .frame(width: width(of: column))
        } else if canEdit {
            SwiftUI.Button {
                handOver(editor.open(cell, text: text))
            } label: {
                inColumn(column, cellText(text, column: column, colors: c))
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(editCellLabel ?? labels.editCell): \(column.title)")
            .accessibilityValue(text)
        } else if column.custom {
            inColumn(
                column,
                renderCell(AcmeTableCell(rowId: row.id, column: column.key, value: text))
                    .padding(.horizontal, theme.space.s3)
                    .padding(.vertical, theme.space.s2)
            )
        } else {
            inColumn(column, cellText(text, column: column, colors: c))
        }
    }

    private func cellText(_ text: String, column: TableColumn, colors c: ColorTokens) -> some View {
        AcmeText.styled(
            text,
            variant: .body,
            tone: .inherit,
            color: c.tableText,
            alignment: column.numeric ? .trailing : .leading,
            lineLimit: 1
        )
        .padding(theme.space.s3)
    }

    @ViewBuilder
    private func columnHeader(_ column: TableColumn, colors c: ColorTokens) -> some View {
        let isSorted = sort?.column == column.key
        let direction = isSorted ? sort?.direction : nil

        Group {
            if column.sortable && onSortChange != nil {
                SwiftUI.Button {
                    toggleSort(for: column)
                } label: {
                    inColumn(column, headerCell(column: column, direction: direction, colors: c))
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(column.title)
                .accessibilityValue(sortValue(direction))
                .accessibilityAddTraits(.isHeader)
            } else {
                inColumn(column, headerCell(column: column, direction: direction, colors: c))
                    .accessibilityAddTraits(.isHeader)
            }
        }
    }

    /// A header with a grip, in the place of the padding before its title.
    private func movableHeader(
        _ column: TableColumn, among columns: [TableColumn], colors c: ColorTokens
    ) -> some View {
        let index = columns.firstIndex(of: column) ?? 0
        let held = heldColumn.flatMap { $0.columns == columns.map(\.key) ? $0 : nil }
        let isHeld = held?.from == index
        let side: Alignment? = held.flatMap { held in
            held.to == index && held.to != held.from ? (held.to < held.from ? .leading : .trailing) : nil
        }
        let color = isHeld ? c.tableHeaderTextHover : c.tableHeaderText
        let sorts = column.sortable && onSortChange != nil
        let direction = sort?.column == column.key ? sort?.direction : nil
        let title = headerCell(column: column, direction: direction, colors: c, color: color, besideGrip: true)

        // Measured by what does not fill the column, so that all of the header around the title of
        // a sortable one can be pressed.
        return inColumn(
            column,
            HStack(spacing: 0) {
                Color.clear.frame(width: theme.space.s8, height: 1)
                title
            }
            .hidden()
        )
        .overlay {
            HStack(spacing: 0) {
                if column.numeric { Spacer(minLength: 0) }
                TableColumnGrip(
                    label: "\(moveColumnLabel ?? labels.moveColumn): \(column.title)",
                    color: color,
                    place: index,
                    count: columns.count,
                    takes: { takes($0, $1, of: index, among: columns) },
                    onBegin: { liftColumn(index, of: columns, by: $0) },
                    onDrag: dragColumn,
                    onEnd: { dropColumn(moves: $0) },
                    onStep: { to in
                        AcmeHaptics.selection()
                        moveColumn(from: index, to: to)
                        // One that moved to or from the edge where the first column stays is
                        // another element there.
                        DispatchQueue.main.async { focusedGrip = column.key }
                    }
                )
                .accessibilityFocused($focusedGrip, equals: column.key)
                if sorts {
                    SwiftUI.Button {
                        toggleSort(for: column)
                    } label: {
                        title
                            .frame(maxWidth: column.numeric ? nil : .infinity, alignment: .leading)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(column.title)
                    .accessibilityValue(sortValue(direction))
                    .accessibilityAddTraits(.isHeader)
                } else {
                    title.accessibilityAddTraits(.isHeader)
                    if !column.numeric { Spacer(minLength: 0) }
                }
            }
        }
        .background(isHeld ? c.tableBackground : .clear)
        .overlay(alignment: side ?? .leading) {
            // Where the column goes once it is let go.
            if side != nil { c.borderFocus.frame(width: theme.border.widthThick).allowsHitTesting(false) }
        }
    }

    private func sortValue(_ direction: SortDirection?) -> String {
        switch direction {
        case .ascending: ascendingLabel ?? labels.sortedAscending
        case .descending: descendingLabel ?? labels.sortedDescending
        case nil: ""
        }
    }

    private func headerCell(
        column: TableColumn,
        direction: SortDirection?,
        colors c: ColorTokens,
        color: Color? = nil,
        besideGrip: Bool = false
    ) -> some View {
        HStack(spacing: theme.space.s1) {
            AcmeText.styled(
                column.title,
                variant: .label,
                tone: .inherit,
                color: color ?? c.tableHeaderText,
                lineLimit: 1
            )
            if column.sortable {
                let icon: IconName = switch direction {
                case .ascending: .arrowUp
                case .descending: .arrowDown
                case nil: .arrowUpDown
                }
                AcmeIcon(icon, size: .xs, color: color ?? c.tableHeaderText)
            }
        }
        .padding(.leading, besideGrip ? 0 : theme.space.s3)
        .padding(.trailing, theme.space.s3)
        .padding(.vertical, theme.space.s2_5)
        .frame(minHeight: theme.sizes.targetMin)
    }
}

/// The content of a table, header and rows, as a place to measure in.
private struct TableSpace: Hashable {}

/// Parts of a table that stay in view while the rest of it scrolls. They only move as they are
/// drawn: the layout, by which the table finds the rows it has to draw, is the same.
private extension View {
    /// Keeps a view at the top of the scroll view that moves the rows, the table's own or that of
    /// the page around it, till the end of the table.
    func sticksToTop(_ sticks: Bool) -> some View {
        visualEffect { content, proxy in
            content.offset(y: sticks ? TableStickiness.top(in: proxy) : 0)
        }
    }

    /// Keeps a view at the leading edge of the table as its columns scroll.
    func sticksToLeading() -> some View {
        modifier(StickyLeading())
    }
}

private struct StickyLeading: ViewModifier {
    @Environment(\.layoutDirection) private var layoutDirection

    func body(content: Content) -> some View {
        let mirrored = layoutDirection == .rightToLeft
        content.visualEffect { content, proxy in
            content.offset(x: TableStickiness.leading(in: proxy, mirrored: mirrored))
        }
    }
}

/// How far a sticky part is from its place in the table, counted from the top and from the
/// leading edge.
private enum TableStickiness {
    /// The bounds of a scroll view leave out what a bar covers of it.
    nonisolated static func top(in proxy: GeometryProxy) -> CGFloat {
        guard let visible = proxy.bounds(of: .scrollView(axis: .vertical)),
            let table = proxy.bounds(of: .named(TableSpace()))
        else { return 0 }
        return max(0, min(visible.minY, table.maxY - proxy.size.height))
    }

    nonisolated static func leading(in proxy: GeometryProxy, mirrored: Bool) -> CGFloat {
        guard let visible = proxy.bounds(of: .scrollView(axis: .horizontal)) else { return 0 }
        // Bounds count from the left in any language.
        return max(0, mirrored ? proxy.size.width - visible.maxX : visible.minX)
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
            VStack(alignment: .leading, spacing: 0) {
                if isNear || pinned {
                    VStack(alignment: .leading, spacing: 0) { rows() }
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
            VStack(alignment: .leading, spacing: 0) { rows() }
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
