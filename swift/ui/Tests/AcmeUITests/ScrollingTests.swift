import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

/// A view in a window the size of a phone, and what UIKit has made of it.
@MainActor
final class HostedView {
    let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 390, height: 844))

    init<Content: View>(_ content: Content) {
        window.rootViewController = UIHostingController(rootView: content)
        window.makeKeyAndVisible()
        settle()
    }

    func settle() {
        window.layoutIfNeeded()
        RunLoop.main.run(until: Date().addingTimeInterval(0.3))
    }

    /// The scroll views, from the outermost in.
    var scrollViews: [UIScrollView] {
        func collect(_ view: UIView) -> [UIScrollView] {
            ((view as? UIScrollView).map { [$0] } ?? []) + view.subviews.flatMap(collect)
        }
        return collect(window)
    }

    /// The layers without sublayers: a text, an icon or a shape each.
    func leaves(in visible: CGRect? = nil) -> [CALayer] {
        func collect(_ layer: CALayer) -> [CALayer] {
            guard let sublayers = layer.sublayers, !sublayers.isEmpty else { return [layer] }
            return sublayers.flatMap(collect)
        }
        let all = collect(window.layer)
        guard let visible else { return all }
        return all.filter { layer in
            layer.contents != nil && visible.contains(layer.convert(layer.bounds, to: window.layer))
        }
    }

    func scrollToEnd(_ scrollView: UIScrollView) {
        let end = scrollView.contentSize.height - scrollView.bounds.height
            + scrollView.adjustedContentInset.bottom
        scrollView.setContentOffset(CGPoint(x: scrollView.contentOffset.x, y: end), animated: false)
        settle()
    }
}

@MainActor
final class ScrollingTests: XCTestCase {
    private func menuSheet(count: Int) -> HostedView {
        HostedView(
            AcmeTheme {
                AcmeBottomSheetOverlay(title: "Actions", onDismiss: {}) {
                    AcmeMenuList(
                        items: (0..<count).map { MenuItem(label: "Action \($0)") {} },
                        onSelect: {}
                    )
                }
            }
        )
    }

    func testLongMenuScrollsInsideItsSheet() throws {
        for count in [40, 200] {
            let hosted = menuSheet(count: count)
            let list = try XCTUnwrap(hosted.scrollViews.first, "\(count) items do not scroll")
            let frame = list.convert(list.bounds, to: hosted.window)
            XCTAssertGreaterThan(frame.minY, 0)
            XCTAssertLessThanOrEqual(frame.maxY, hosted.window.bounds.maxY)
            XCTAssertLessThanOrEqual(list.bounds.height - list.adjustedContentInset.bottom, 360.5)
            let row = AcmeThemeData().sizes.listRow
            XCTAssertGreaterThanOrEqual(list.contentSize.height, row * CGFloat(count) - 1)
        }
    }

    func testShortMenuTakesOnlyTheHeightOfItsItems() throws {
        let list = try XCTUnwrap(menuSheet(count: 3).scrollViews.first)
        let row = AcmeThemeData().sizes.listRow
        XCTAssertEqual(list.contentSize.height, row * 3, accuracy: 0.5)
        XCTAssertEqual(
            list.bounds.height - list.adjustedContentInset.bottom, row * 3, accuracy: 0.5)
    }

    func testOptionListTakesTheHeightOfItsOptionsUpToItsMaximum() throws {
        // Options with a description are taller than those without.
        func list(count: Int) throws -> UIScrollView {
            let hosted = HostedView(
                AcmeTheme {
                    AcmeBottomSheetOverlay(title: "City", onDismiss: {}) {
                        PickerOptionList(
                            options: (0..<count).map {
                                SelectOption(
                                    value: $0, label: "City \($0)",
                                    description: $0 == 0 ? "The capital" : nil)
                            },
                            maxHeight: 360,
                            isSelected: { $0 == 1 },
                            onSelect: { _ in }
                        )
                    }
                }
            )
            return try XCTUnwrap(hosted.scrollViews.first)
        }
        func height(_ list: UIScrollView) -> CGFloat {
            list.bounds.height - list.adjustedContentInset.bottom
        }
        let short = try list(count: 3)
        XCTAssertGreaterThan(short.contentSize.height, 100)
        XCTAssertLessThan(short.contentSize.height, 250)
        XCTAssertEqual(height(short), short.contentSize.height, accuracy: 0.5)

        for count in [30, 200] {
            let long = try list(count: count)
            XCTAssertEqual(height(long), 360, accuracy: 0.5)
            XCTAssertGreaterThan(long.contentSize.height, 1000)
        }
    }

    private func table(rows: Int, groupBy: String? = nil) -> AcmeTable {
        AcmeTable(
            label: "Orders",
            columns: [
                TableColumn(key: "name", title: "Name"), TableColumn(key: "state", title: "State"),
            ],
            rows: (0..<rows).map {
                TableRow(id: "\($0)", cells: ["name": "Order \($0)", "state": "State \($0 % 3)"])
            },
            groupBy: groupBy
        )
    }

    func testLargeTableInAPageDrawsOnlyTheRowsNearTheScreen() throws {
        for groupBy in [nil, "state"] {
            let hosted = HostedView(
                AcmeTheme {
                    ScrollView {
                        VStack {
                            Color.clear.frame(height: 300)
                            table(rows: 1000, groupBy: groupBy)
                        }
                    }
                }
            )
            let page = try XCTUnwrap(hosted.scrollViews.first)
            let height = page.contentSize.height
            XCTAssertGreaterThan(height, 40_000)
            XCTAssertLessThan(hosted.leaves().count, 500)

            hosted.scrollToEnd(page)
            XCTAssertLessThan(hosted.leaves().count, 500)
            XCTAssertEqual(page.contentSize.height, height, accuracy: 10)
            // The last rows are there: more than twenty texts fit on the screen in two columns.
            XCTAssertGreaterThan(hosted.leaves(in: hosted.window.bounds).count, 20)
        }
    }

    func testLargeTableOfAGivenHeightScrollsItsRowsAndDrawsThoseInView() throws {
        let hosted = HostedView(AcmeTheme { table(rows: 1000).frame(height: 400) })
        let scrollView = try XCTUnwrap(hosted.scrollViews.first)
        XCTAssertEqual(scrollView.bounds.height, 400, accuracy: 1)
        XCTAssertGreaterThan(scrollView.contentSize.height, 40_000)
        XCTAssertLessThan(hosted.leaves().count, 500)

        hosted.scrollToEnd(scrollView)
        XCTAssertLessThan(hosted.leaves().count, 500)
        let frame = scrollView.convert(scrollView.bounds, to: hosted.window)
        XCTAssertGreaterThan(hosted.leaves(in: frame).count, 10)
    }

    func testShortTableOutsideAPageKeepsItsOwnHeight() throws {
        let hosted = HostedView(AcmeTheme { table(rows: 3) })
        let scrollView = try XCTUnwrap(hosted.scrollViews.first)
        XCTAssertEqual(scrollView.bounds.height, scrollView.contentSize.height, accuracy: 0.5)
        XCTAssertLessThan(scrollView.bounds.height, 300)

        // Its columns start at the leading edge, as they do in a page.
        let frame = scrollView.convert(scrollView.bounds, to: hosted.window)
        let first = try XCTUnwrap(
            hosted.leaves(in: frame).map { $0.convert($0.bounds, to: hosted.window.layer).minX }.min())
        XCTAssertLessThan(first, frame.minX + 20)
    }

    func testGroupedTableHasRoomForEveryGroup() throws {
        func height(groupBy: String?) throws -> CGFloat {
            let hosted = HostedView(
                AcmeTheme { ScrollView { table(rows: 6, groupBy: groupBy) } })
            return try XCTUnwrap(hosted.scrollViews.first).contentSize.height
        }
        // Three groups, each under a header of a line of text and its padding.
        XCTAssertGreaterThan(try height(groupBy: "state"), try height(groupBy: nil) + 3 * 30)
    }
}
