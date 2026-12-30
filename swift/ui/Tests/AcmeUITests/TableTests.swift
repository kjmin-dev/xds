import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

@MainActor
final class TableTests: XCTestCase {
    private func table(
        rows: Int, stickyHeader: Bool = false, stickyFirstColumn: Bool = false,
        selectable: Bool = false, filterable: Bool = false
    ) -> AcmeTable {
        AcmeTable(
            label: "Orders",
            columns: (0..<6).map { TableColumn(key: "\($0)", title: "Column \($0)") },
            rows: (0..<rows).map { row in
                TableRow(
                    id: "\(row)",
                    cells: Dictionary(uniqueKeysWithValues: (0..<6).map { ("\($0)", "\(row)-\($0)") }))
            },
            stickyHeader: stickyHeader,
            stickyFirstColumn: stickyFirstColumn,
            selectable: selectable,
            filterable: filterable
        )
    }

    /// What is drawn in a part of the scroll view that is seen, away from its rounded corners.
    private func image(_ hosted: HostedView, of view: UIView, _ part: CGRect) -> Data? {
        let frame = view.convert(view.bounds, to: hosted.window)
        return hosted.image(of: part.offsetBy(dx: frame.minX, dy: frame.minY))
    }

    // behavior: Table.headerStaysInItsScroll
    func testStickyHeaderStaysOverRowsTheTableScrolls() throws {
        for sticky in [false, true] {
            let hosted = HostedView(
                AcmeTheme { table(rows: 1000, stickyHeader: sticky, filterable: true).frame(height: 400) })
            let scroll = try XCTUnwrap(hosted.scrollViews.first)
            // The header row and its filters.
            let header = CGRect(x: 20, y: 4, width: 330, height: 76)
            let under = CGRect(x: 20, y: 120, width: 330, height: 200)
            let (before, rows) = (image(hosted, of: scroll, header), image(hosted, of: scroll, under))
            scroll.contentOffset.y = 20_010
            hosted.settle()
            XCTAssertEqual(image(hosted, of: scroll, header) == before, sticky)
            XCTAssertNotEqual(image(hosted, of: scroll, under), rows, "the rows went on")
            XCTAssertLessThan(hosted.leaves().count, 1200, "only those near the view are drawn")

            hosted.scrollToEnd(scroll)
            XCTAssertEqual(image(hosted, of: scroll, header) == before, sticky)
        }
    }

    // behavior: Table.headerStaysInPage
    func testStickyHeaderStaysInAPageUnderItsBarTillTheTableEnds() throws {
        let hosted = HostedView(
            AcmeTheme {
                ScrollView {
                    VStack(spacing: 0) {
                        Color.clear.frame(height: 200)
                        table(rows: 200, stickyHeader: true)
                        Color.clear.frame(height: 2000)
                    }
                }
            })
        hosted.window.rootViewController?.additionalSafeAreaInsets.top = 60
        hosted.settle()
        let page = try XCTUnwrap(hosted.scrollViews.first)
        let tableScroll = try XCTUnwrap(hosted.scrollViews.last)
        let bar = page.adjustedContentInset.top
        let before = image(hosted, of: tableScroll, CGRect(x: 20, y: 4, width: 330, height: 36))
        let headerHeight = defaultTheme.sizes(for: .touch).targetMin + 1
        let headerFoot = image(
            hosted, of: tableScroll, CGRect(x: 20, y: headerHeight - 32, width: 330, height: 26))
        let height = page.contentSize.height

        page.contentOffset.y = 3000
        hosted.settle()
        let top = CGRect(x: 20, y: bar + 4, width: 330, height: 36)
        XCTAssertEqual(hosted.image(of: top), before)
        XCTAssertEqual(page.contentSize.height, height, accuracy: 1)
        XCTAssertLessThan(hosted.leaves().count, 1200)

        // The last rows take it along out of the page.
        for _ in 0..<2 {
            // Again once the last rows are drawn, and the table knows its height to the point.
            page.contentOffset.y = 200 + tableScroll.bounds.height - bar - 34
            hosted.settle()
        }
        XCTAssertNotEqual(hosted.image(of: top), before)
        // What is left of the table at the top is the foot of its header, titles and all.
        let frame = tableScroll.convert(tableScroll.bounds, to: hosted.window)
        XCTAssertEqual(frame.maxY, bar + 34, accuracy: 0.5)
        let foot = CGRect(x: 20, y: bar + 2, width: 330, height: 26)
        XCTAssertEqual(hosted.image(of: foot), headerFoot)
    }

    // behavior: Table.firstColumnStays
    func testStickyFirstColumnStaysAtTheLeadingEdge() throws {
        for direction in [LayoutDirection.leftToRight, .rightToLeft] {
            for sticky in [false, true] {
                let hosted = HostedView(
                    AcmeTheme {
                        table(rows: 5, stickyHeader: true, stickyFirstColumn: sticky, selectable: true)
                            .frame(height: 300)
                    }
                    .environment(\.layoutDirection, direction))
                let scroll = try XCTUnwrap(hosted.scrollViews.first)
                let mirrored = direction == .rightToLeft
                let width = scroll.bounds.width
                // The checkboxes and the first column, in the header and in every row.
                let first = CGRect(x: mirrored ? width - 130 : 10, y: 10, width: 120, height: 230)
                let rest = CGRect(x: mirrored ? 10 : 180, y: 10, width: 200, height: 230)
                let (before, others) = (image(hosted, of: scroll, first), image(hosted, of: scroll, rest))
                scroll.contentOffset.x += mirrored ? -170 : 170
                hosted.settle()
                XCTAssertEqual(image(hosted, of: scroll, first) == before, sticky, "\(direction)")
                XCTAssertNotEqual(image(hosted, of: scroll, rest), others, "the others went on")
            }
        }
    }

    func testColumnsLineUpWhateverIsInThem() throws {
        let hosted = HostedView(
            AcmeTheme {
                AcmeTable(
                    label: "Orders",
                    columns: ["a", "b", "c"].map { TableColumn(key: $0, title: "Title \($0)", minWidth: 60) },
                    rows: [
                        TableRow(id: "1", cells: ["a": "1", "b": "2", "c": "3"]),
                        TableRow(id: "2", cells: ["a": "A much longer cell", "b": "2", "c": "3"]),
                        TableRow(id: "3", cells: ["a": "1", "b": "Also long", "c": "3"]),
                    ])
            })
        let scroll = try XCTUnwrap(hosted.scrollViews.first)
        let texts = hosted.leaves(in: scroll.convert(scroll.bounds, to: hosted.window))
            .map { $0.convert($0.bounds, to: hosted.window.layer) }
        let rows = Dictionary(grouping: texts) { Int($0.midY / 20) }.values.map { row in
            row.sorted { $0.minX < $1.minX }
        }
        XCTAssertEqual(rows.count, 4)
        for row in rows {
            XCTAssertEqual(row.count, 3)
            for (cell, other) in zip(row, rows[0]) {
                XCTAssertEqual(cell.minX, other.minX, accuracy: 1, "\(rows)")
            }
            for (cell, next) in zip(row, row.dropFirst()) {
                XCTAssertLessThan(cell.maxX, next.minX, "runs into the next column")
            }
        }
    }

    // behavior: Table.wordsStayWhole
    func testEveryCellIsOnOneLineAndTheTableScrollsWhereTheyDoNotFit() throws {
        let long = "Wolfeschlegelsteinhausenbergerdorff"
        let hosted = HostedView(
            AcmeTheme {
                AcmeTable(
                    label: "People",
                    columns: ["a", "b", "c"].map { TableColumn(key: $0, title: "Title \($0)", minWidth: 60) },
                    rows: [
                        TableRow(id: "1", cells: ["a": "Ada", "b": "Core", "c": "Seoul"]),
                        TableRow(id: "2", cells: ["a": "A name of several words", "b": long, "c": "Seoul"]),
                    ])
            },
            width: 320)
        let scroll = try XCTUnwrap(hosted.scrollViews.first)
        XCTAssertGreaterThan(scroll.contentSize.width, scroll.bounds.width + 100)
        // The rows' texts, whether they are in view or not.
        let texts = hosted.leaves().filter { $0.contents != nil }.map(\.bounds.size)
        let widest = try XCTUnwrap(texts.map(\.width).max())
        let body = UIFont.systemFont(ofSize: defaultTheme.typography.body.fontSize)
        let word = (long as NSString).size(withAttributes: [.font: body]).width
        XCTAssertGreaterThanOrEqual(widest, word - 2, "\(texts)")
        XCTAssertLessThan(
            try XCTUnwrap(texts.map(\.height).max()), body.lineHeight * 1.8, "a cell takes two lines")
    }

    func testStickyPartsLeaveATableAtRestAsItIs() throws {
        func rest(sticky: Bool) throws -> Data? {
            let hosted = HostedView(
                AcmeTheme {
                    table(rows: 8, stickyHeader: sticky, stickyFirstColumn: sticky, selectable: true, filterable: true)
                })
            let scroll = try XCTUnwrap(hosted.scrollViews.first)
            return image(hosted, of: scroll, scroll.bounds.insetBy(dx: 20, dy: 2))
        }
        XCTAssertEqual(try rest(sticky: true), try rest(sticky: false))
    }

    // behavior: Table.filtersWithoutAccents
    func testAFilterFindsACellWithoutItsAccents() {
        let rows = [TableRow(id: "1", cells: ["name": "José"]), TableRow(id: "2", cells: ["name": "Müller"])]
        func found(_ typed: String) -> [String] {
            AcmeTable.matching(rows, filters: [TableFilter(column: "name", value: typed)]).map(\.id)
        }
        XCTAssertEqual(found("jose"), ["1"])
        XCTAssertEqual(found("MULLER"), ["2"])
        XCTAssertEqual(found(" müller "), ["2"])
        XCTAssertEqual(found("zoe"), [])
        XCTAssertEqual(found("  "), ["1", "2"])
    }

    // behavior: Table.columnsDecide
    func testWhatAColumnSaysWinsOverTheTable() throws {
        let columns = [
            TableColumn(key: "yes", title: "Yes", filterable: true, editable: true, hideable: true),
            TableColumn(key: "no", title: "No", filterable: false, editable: false, hideable: false),
            TableColumn(key: "table", title: "Table"),
        ]
        func keys(_ matches: (AcmeTableColumn) -> Bool) -> [String] { columns.filter(matches).map(\.key) }
        XCTAssertEqual(keys { AcmeTable.canEdit($0, editable: true) }, ["yes", "table"])
        XCTAssertEqual(keys { AcmeTable.canEdit($0, editable: false) }, ["yes"])
        XCTAssertEqual(keys { AcmeTable.hasFilter($0, filterable: true) }, ["yes", "table"])
        XCTAssertEqual(keys { AcmeTable.hasFilter($0, filterable: false) }, ["yes"])
        XCTAssertEqual(AcmeTable.hideable(columns).map(\.key), ["yes", "table"])
        XCTAssertEqual(AcmeTable.hideable([columns[1]]), [], "not all of them where none is left")

        // The fields of the filters, as they are drawn.
        for (filterable, count) in [(true, 2), (false, 1)] {
            let hosted = HostedView(
                AcmeTheme {
                    AcmeTable(
                        label: "Orders", columns: columns, rows: [TableRow(id: "1", cells: [:])],
                        filterable: filterable)
                })
            XCTAssertEqual(hosted.views(UITextField.self).count, count)
        }
    }

    // behavior: Table.editsCells
    // A press on a cell is out of reach here, as is a hardware keyboard, so what the table does on
    // each is tested as the rule it goes by.
    func testTheTextOfAnEditedCellIsHandedOverOnce() {
        let name = TableCellEditor.Cell(rowId: "1", column: "name")
        let owner = TableCellEditor.Cell(rowId: "2", column: "owner")
        let plan = AcmeTableCellEdit(rowId: "1", column: "name", value: "Plan")

        var editor = TableCellEditor()
        XCTAssertNil(editor.open(name, text: "Brief"))
        editor.draft = "Plan"
        XCTAssertEqual(editor.commit(name), plan)
        XCTAssertNil(editor.commit(name), "the field loses the focus after Return")

        XCTAssertNil(editor.open(name, text: "Brief"))
        editor.draft = "Plan"
        XCTAssertEqual(editor.open(owner, text: "Grace"), plan)
        XCTAssertEqual(editor.draft, "Grace")
        XCTAssertNil(editor.commit(name), "the first field loses the focus after the second is open")
        XCTAssertEqual(editor.cell, owner)

        editor.draft = "Joan"
        editor.cancel()
        XCTAssertNil(editor.commit(owner))
        XCTAssertNil(editor.cell)
    }

    private let services = [
        TableRow(id: "api", cells: ["name": "Gateway", "state": "Running"]),
        TableRow(id: "mail", cells: ["name": "Mail", "state": "Stopped"]),
    ]
    private let drawn = [
        TableColumn(key: "name", title: "Service"),
        TableColumn(key: "state", title: "State", custom: true),
        TableColumn(key: "action", title: "Action", custom: true),
    ]

    // behavior: Table.drawsCustomCells
    // What a scroll view holds is out of reach of the elements here, so each cell says itself that
    // it is on screen.
    func testTheAppDrawsTheCellsOfACustomColumn() {
        final class Shown { var cells: Set<AcmeTableCell> = [] }
        func cells(state: String) -> Set<AcmeTableCell> {
            let shown = Shown()
            _ = HostedView(
                AcmeTheme {
                    AcmeTable(
                        label: "Services", columns: drawn, rows: services, filterable: true,
                        filters: [TableFilter(column: "state", value: state)], editable: true,
                        renderCell: { cell in
                            AcmeBadge(cell.value).onAppear { shown.cells.insert(cell) }
                        })
                })
            return shown.cells
        }
        let api = [
            AcmeTableCell(rowId: "api", column: "state", value: "Running"),
            AcmeTableCell(rowId: "api", column: "action", value: ""),
        ]
        let mail = [
            AcmeTableCell(rowId: "mail", column: "state", value: "Stopped"),
            AcmeTableCell(rowId: "mail", column: "action", value: ""),
        ]
        XCTAssertEqual(cells(state: ""), Set(api + mail), "those of the custom columns alone")
        XCTAssertEqual(cells(state: "runn"), Set(api), "the text of the cell is what a filter reads")
        XCTAssertEqual(drawn.filter { AcmeTable.canEdit($0, editable: true) }.map(\.key), ["name"])
    }

    // behavior: Table.pressesRows
    // The parts of a row by themselves, for the same reason.
    func testARowIsPressedOnItsFirstTextAndNotOnTheControlsOfItsCells() throws {
        var pressed: [String] = []
        var stopped: [String] = []
        let hosted = HostedView(
            AcmeTheme {
                PressedRow(action: { pressed.append("mail") }) { _ in
                    HStack {
                        AcmeText("Mail").pressesRow { pressed.append("mail") }
                        AcmeButton("Stop mail") { stopped.append("mail") }
                    }
                }
            })
        XCTAssertEqual(hosted.element("Mail")?.accessibilityTraits.contains(.button), true)
        try hosted.press("Mail")
        XCTAssertEqual(pressed, ["mail"])
        try hosted.press("Stop mail")
        XCTAssertEqual(stopped, ["mail"])
        XCTAssertEqual(pressed, ["mail"])
    }

    func testTheHeaderGoesAcrossATableWiderThanItsColumns() throws {
        for scrollsItself in [false, true] {
            let table = AcmeTable(
                label: "Orders", columns: [TableColumn(key: "name", title: "Name")],
                rows: [TableRow(id: "1", cells: ["name": "Brief"])])
            let hosted = HostedView(
                AcmeTheme {
                    if scrollsItself { table } else { ScrollView { table } }
                })
            let scroll = try XCTUnwrap(hosted.scrollViews.last)
            func color(_ x: CGFloat) -> SIMD3<Double>? {
                image(hosted, of: scroll, CGRect(x: x, y: 12, width: 2, height: 2)).flatMap(Pixels.init)?[0, 0]
            }
            XCTAssertEqual(color(4), color(360), "scrolls itself: \(scrollsItself)")
            XCTAssertNotEqual(color(360), SIMD3(1, 1, 1), "the header's fill, and not the table's")
        }
    }

    func testTheButtonOfARowIsWhereTheTableHasNoneOfItsOwn() {
        XCTAssertEqual(AcmeTable.pressColumn(drawn, editable: false), "name")
        XCTAssertEqual(AcmeTable.pressColumn(drawn, editable: true), "state")
        XCTAssertNil(AcmeTable.pressColumn([drawn[0]], editable: true))
        XCTAssertEqual(AcmeTable.pressColumn([drawn[1], drawn[0]], editable: false), "name")
    }

    // MARK: Columns in an order

    private let planets = [
        TableColumn(key: "name", title: "Name"),
        TableColumn(key: "kind", title: "Kind"),
        TableColumn(key: "moons", title: "Moons", numeric: true),
    ]

    func testTheColumnsAreInTheOrderGivenThoseItDoesNotNameAfterTheRest() {
        func keys(_ order: [String] = [], hidden: [String] = []) -> [String] {
            TableColumnOrder(planets, hidden: hidden, order: order).visible.map(\.key)
        }
        XCTAssertEqual(keys(), ["name", "kind", "moons"])
        XCTAssertEqual(keys(["moons"]), ["moons", "name", "kind"])
        XCTAssertEqual(keys(["moons", "gone", "kind"]), ["moons", "kind", "name"])
        XCTAssertEqual(keys(["moons", "kind", "name"], hidden: ["kind"]), ["moons", "name"])
    }

    // behavior: Table.movesColumns
    func testAColumnMovesAmongTheVisibleOnesAndAHiddenOneKeepsItsPlace() {
        func moved(_ order: [String], hidden: [String] = [], from: Int, to: Int) -> [String] {
            TableColumnOrder(planets, hidden: hidden, order: order).moving(from: from, to: to)
        }
        XCTAssertEqual(moved([], from: 0, to: 2), ["kind", "moons", "name"])
        XCTAssertEqual(moved(["moons"], from: 0, to: 1), ["name", "moons", "kind"])
        XCTAssertEqual(moved([], hidden: ["kind"], from: 0, to: 1), ["moons", "kind", "name"])
        XCTAssertEqual(moved([], from: 1, to: 1), ["name", "kind", "moons"])
    }

    func testAColumnIsLetGoAfterThoseWhoseMiddleTheFingerIsPast() {
        let headers = TableColumnOrder.spans(of: [100, 40, 200], leading: 0, scrolled: 0, pinned: false)
        func from(_ index: Int, _ places: [CGFloat]) -> [Int] {
            places.map { TableColumnOrder.dropPlace(among: headers, from: index, at: $0) }
        }
        XCTAssertEqual(from(0, [10, 119, 121, 239, 241, 999]), [0, 0, 1, 1, 2, 2])
        XCTAssertEqual(from(2, [-5, 49, 51, 119, 300]), [0, 0, 1, 1, 2])
    }

    func testTheHeadersGoWithTheScrollButForAFirstColumnThatStays() {
        func starts(_ scrolled: CGFloat, pinned: Bool) -> [CGFloat] {
            TableColumnOrder.spans(of: [100, 40, 200], leading: 32, scrolled: scrolled, pinned: pinned).map(\.start)
        }
        XCTAssertEqual(starts(0, pinned: false), [32, 132, 172])
        XCTAssertEqual(starts(50, pinned: false), [-18, 82, 122])
        XCTAssertEqual(starts(50, pinned: true), [32, 82, 122])
    }

    /// Where the cell of each column is, and what the table reported.
    @MainActor
    @Observable
    final class Moves {
        @ObservationIgnored var places: [String: CGFloat] = [:]
        @ObservationIgnored var orders: [[String]] = []
        var given: [String]?

        /// The columns from the leading edge on.
        func shown(_ direction: LayoutDirection) -> [String] {
            let sorted = places.sorted { $0.value < $1.value }.map(\.key)
            return direction == .leftToRight ? sorted : sorted.reversed()
        }
    }

    private struct MovesHost: View {
        let moves: Moves
        var hidden: [String] = []
        var sticky = false

        var body: some View {
            AcmeTable(
                label: "Planets",
                columns: ["name", "kind", "moons", "year"].map {
                    TableColumn(key: $0, title: $0, sortable: true, minWidth: 100, custom: true)
                },
                rows: [TableRow(id: "jupiter", cells: ["name": "Jupiter"])],
                onSortChange: { _ in XCTFail("a grip sorts nothing") },
                stickyFirstColumn: sticky,
                hiddenColumns: hidden,
                reorderableColumns: true,
                columnOrder: moves.given,
                onColumnOrderChange: { moves.orders.append($0) },
                renderCell: { cell in
                    AcmeText(cell.column)
                        .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minX } action: {
                            moves.places[cell.column] = $0
                        }
                }
            )
        }
    }

    // behavior: Table.movesColumns
    func testDraggingAGripMovesItsColumnAndReportsOnceOnRelease() throws {
        for direction in [LayoutDirection.leftToRight, .rightToLeft] {
            let moves = Moves()
            let hosted = HostedView(
                AcmeTheme { MovesHost(moves: moves, hidden: ["kind"]) }.environment(\.layoutDirection, direction),
                width: 440)
            let onward: CGFloat = direction == .leftToRight ? 1 : -1
            let first = direction == .leftToRight ? 0 : 2
            XCTAssertEqual(moves.shown(direction), ["name", "moons", "year"])
            XCTAssertEqual(Finger.regions(hosted).count, 3)

            // Its grip is at the start of the first of three headers of 100.
            var finger = try Finger(on: hosted, region: first)
            for step in 1...8 { finger.move(x: onward * 190 * CGFloat(step) / 8, y: 30) }
            hosted.settle()
            XCTAssertEqual(moves.orders, [], "not before the release")
            finger.lift()
            hosted.settle()
            // The hidden column keeps its place, as the visible ones pass it.
            XCTAssertEqual(moves.orders, [["moons", "kind", "name", "year"]])
            XCTAssertEqual(moves.shown(direction), ["moons", "name", "year"])

            // One that the system takes away, and one that ends where it began, move nothing.
            finger = try Finger(on: hosted, region: first)
            finger.move(x: onward * 260)
            finger.cancel()
            finger = try Finger(on: hosted, region: first)
            finger.move(x: onward * 260)
            finger.move(x: onward * 40)
            finger.lift()
            hosted.settle()
            XCTAssertEqual(moves.orders.count, 1)

            // Another order from the app, whose columns it does not name come last.
            moves.given = ["year"]
            hosted.settle()
            XCTAssertEqual(moves.shown(direction), ["year", "name", "moons"])
            finger = try Finger(on: hosted, region: 2 - first)
            finger.move(x: -onward * 210)
            finger.lift()
            hosted.settle()
            XCTAssertEqual(moves.orders.last, ["moons", "year", "kind", "name"])
            XCTAssertEqual(moves.shown(direction), ["year", "name", "moons"], "the app has not taken it")
        }
    }

    // behavior: Table.movesColumns
    // No frame is drawn here that the scroller could go by, so the test scrolls in its place.
    func testAColumnIsLetGoWhereTheTableHasScrolledUnderTheFinger() throws {
        for (direction, sticky) in [(LayoutDirection.leftToRight, false), (.leftToRight, true), (.rightToLeft, true)] {
            let moves = Moves()
            let hosted = HostedView(
                AcmeTheme { MovesHost(moves: moves, sticky: sticky) }.environment(\.layoutDirection, direction),
                width: 300)
            let scroll = try XCTUnwrap(hosted.scrollViews.first)
            let mirrored = direction == .rightToLeft
            // The grip of the second column, at 116 of the 300 the table shows of 400.
            let finger = try Finger(on: hosted, region: mirrored ? 2 : 1)
            finger.move(x: mirrored ? -180 : 180)
            scroll.contentOffset.x = mirrored ? 0 : scroll.contentSize.width - scroll.bounds.width
            finger.move(x: mirrored ? -180 : 180)
            finger.lift()
            hosted.settle()
            XCTAssertEqual(moves.orders, [["name", "moons", "year", "kind"]], "\(direction), sticky \(sticky)")
        }
    }

    func testAFingerNearTheEdgeOfTheTableScrollsItSideways() throws {
        let hosted = HostedView(AcmeTheme { MovesHost(moves: Moves()) }, width: 300)
        let scroll = try XCTUnwrap(hosted.scrollViews.first)
        let grip = try XCTUnwrap(Finger.regions(hosted).first)
        let scroller = EdgeScroller(axis: .horizontal)
        var moved: [CGFloat] = []
        func finger(_ x: CGFloat) {
            scroller.move(
                to: PanRegion.Drag(translation: CGSize(width: x - 16, height: 0), velocity: .zero, location: CGPoint(x: x, y: 20)))
            scroller.scroll(for: 0.05)
        }
        scroller.begin(around: grip) { moved.append($0) }
        finger(150)
        XCTAssertEqual(scroll.contentOffset.x, 0)
        XCTAssertEqual(moved, [134])
        finger(299)
        let once = scroll.contentOffset.x
        XCTAssertGreaterThan(once, 10)
        XCTAssertEqual(moved.last, 283 + once, "with what went by under the finger")
        for _ in 0..<20 { finger(299) }
        XCTAssertEqual(scroll.contentOffset.x, scroll.contentSize.width - scroll.bounds.width, accuracy: 0.5)
        for _ in 0..<20 { finger(1) }
        XCTAssertEqual(scroll.contentOffset.x, 0)
        scroller.end()
    }

    func testAGripTakesNoTouchWhereTheTableDoesNotShowIt() throws {
        for sticky in [false, true] {
            let hosted = HostedView(
                AcmeTheme { MovesHost(moves: Moves(), sticky: sticky).padding(.leading, 60) }, width: 300)
            let scroll = try XCTUnwrap(hosted.scrollViews.first)
            func taken(_ x: CGFloat) -> Bool {
                Finger.regions(hosted).contains { anchor in
                    guard let coordinator = anchor.pan.delegate as? PanRegion.Coordinator else { return false }
                    return coordinator.holds(CGPoint(x: x, y: anchor.convert(anchor.bounds, to: nil).midY), of: anchor.pan)
                }
            }
            XCTAssertTrue(taken(60 + 16), "the first")
            XCTAssertTrue(taken(60 + 116), "the second")
            // The grip of the second column goes under a first one that stays, or out of the table.
            scroll.contentOffset.x = sticky ? 60 : 120
            hosted.settle()
            XCTAssertFalse(taken(sticky ? 60 + 56 : 60 - 4), "sticky \(sticky)")
        }
    }

    // behavior: Table.movesColumns
    // By itself, since what a scroll view holds is out of reach of the elements here.
    func testVoiceOverHasAGripAsASliderFromTheFirstPlaceToTheLast() throws {
        struct Host: View {
            let steps: ([Int]) -> Void
            @State private var place = 0

            var body: some View {
                AcmeTheme {
                    TableColumnGrip(
                        label: "Move column: Name", color: .black, place: place, count: 3,
                        takes: { _, _ in true }, onBegin: { _ in }, onDrag: { _ in }, onEnd: { _ in },
                        onStep: { to in
                            steps([place, to])
                            place = to
                        }
                    )
                }
            }
        }
        var steps: [[Int]] = []
        let hosted = HostedView(Host { steps.append($0) })
        func grip() throws -> NSObject { try XCTUnwrap(hosted.element("Move column: Name")) }
        XCTAssertTrue(try grip().accessibilityTraits.contains(.adjustable))
        XCTAssertEqual(try grip().accessibilityValue, "1 / 3")
        try grip().accessibilityDecrement()
        hosted.settle()
        XCTAssertEqual(steps, [], "there is nowhere to go before the first place")
        try grip().accessibilityIncrement()
        hosted.settle()
        XCTAssertEqual(try grip().accessibilityValue, "2 / 3")
        try grip().accessibilityIncrement()
        hosted.settle()
        try grip().accessibilityIncrement()
        hosted.settle()
        XCTAssertEqual(steps, [[0, 1], [1, 2]])
        XCTAssertEqual(try grip().accessibilityValue, "3 / 3")
    }
}
