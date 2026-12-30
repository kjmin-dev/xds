import SwiftUI
import XCTest

@testable import AcmeUI

@MainActor
final class MenuTests: XCTestCase {
    func testTheItemThatIsTheCurrentChoiceSaysSo() throws {
        for selected in [true, false] {
            // The row alone: SwiftUI makes the elements of a scroll view only for a screen reader.
            let view = HostedView(
                AcmeTheme {
                    MenuRow(item: MenuItem(label: "Newest", selected: selected) {}, onSelect: {})
                }
            )
            let traits = try XCTUnwrap(view.element("Newest")).accessibilityTraits
            XCTAssertEqual(traits.contains(.selected), selected)
            XCTAssertTrue(traits.contains(.button))
        }
    }

    // MARK: Submenus

    private var chosen: [String] = []
    private var closed = 0

    private func act(_ label: String) -> MenuItem {
        MenuItem(label: label) { self.chosen.append(label) }
    }

    private var nested: [MenuItem] {
        [
            act("Rename"),
            MenuItem(
                label: "Share",
                items: [
                    act("Copy the link"),
                    MenuItem(label: "Send to", items: [act("The team"), act("Everyone")]),
                ]
            ),
            MenuItem(label: "Export", disabled: true, items: [act("PDF")]),
        ]
    }

    /// The sheet with its rows alone: SwiftUI makes the elements of a scroll view only for a screen
    /// reader.
    private func sheet() -> HostedView {
        let close = { self.closed += 1 }
        return HostedView(
            AcmeTheme {
                MenuLevels(label: "Report", items: nested, onClose: close) { items, _, open in
                    VStack(spacing: 0) {
                        ForEach(items) { MenuRow(item: $0, onOpen: open, onSelect: close) }
                    }
                }
            }
        )
    }

    /// The labels of what the sheet shows, in the order of a screen reader.
    private func shown(_ view: HostedView) -> [String] {
        view.elements.compactMap(\.accessibilityLabel).filter { $0 != "Close" }
    }

    private func escape(_ view: HostedView, from label: String) throws {
        var element: NSObject? = try XCTUnwrap(view.element(label))
        while let current = element, !current.accessibilityPerformEscape() {
            element = (current as? UIAccessibilityElement)?.accessibilityContainer as? NSObject
                ?? (current as? UIView)?.superview
                ?? current.value(forKey: "accessibilityContainer") as? NSObject
        }
        XCTAssertNotNil(element, "nothing takes the escape gesture")
        view.settle()
    }

    // behavior: Menu.opensSubmenus
    func testTheSheetShowsTheItemsOfAnItemInPlaceOfItsOwn() throws {
        let view = sheet()
        XCTAssertEqual(shown(view), ["Report", "Rename", "Share", "Export"])
        let disabled = try XCTUnwrap(view.element("Export"))
        XCTAssertTrue(disabled.accessibilityTraits.contains(.notEnabled))
        try view.press("Share")
        XCTAssertEqual(shown(view), ["Share", "Back", "Copy the link", "Send to"])
        XCTAssertTrue(try XCTUnwrap(view.element("Share")).accessibilityTraits.contains(.header))
        try view.press("Send to")
        XCTAssertEqual(shown(view), ["Send to", "Back", "The team", "Everyone"])
        XCTAssertEqual(chosen, [])
        XCTAssertEqual(closed, 0)
    }

    // behavior: Menu.leavesSubmenus
    func testTheWayBackLeadsToTheItemsBefore() throws {
        let view = sheet()
        try view.press("Share")
        try view.press("Send to")
        try view.press("Back")
        XCTAssertEqual(shown(view), ["Share", "Back", "Copy the link", "Send to"])
        try escape(view, from: "Copy the link")
        XCTAssertEqual(shown(view), ["Report", "Rename", "Share", "Export"])
        XCTAssertEqual(closed, 0)
        try escape(view, from: "Rename")
        XCTAssertEqual(closed, 1)
        XCTAssertEqual(chosen, [])
    }

    // behavior: Menu.choosesInSubmenu
    func testAChoiceAmongTheItemsOfAnItemRunsAndClosesTheSheet() throws {
        let view = sheet()
        try view.press("Share")
        try view.press("Send to")
        try view.press("Everyone")
        XCTAssertEqual(chosen, ["Everyone"])
        XCTAssertEqual(closed, 1)
    }

    func testTheSheetComesBackToTheItemItWentInFrom() throws {
        let items = (0..<60).map { act("Row \($0)") } + [MenuItem(label: "More", items: [act("PDF")])]
            + (60..<80).map { act("Row \($0)") }
        let view = HostedView(
            AcmeTheme { AcmeMenuSheet(label: "Report", items: items, path: ["More"], onClose: {}) })
        let row = AcmeThemeData().sizes.listRow
        XCTAssertEqual(shown(view), ["More", "Back"])
        XCTAssertEqual(try XCTUnwrap(view.scrollViews.first).contentSize.height, row, accuracy: 0.5)
        try view.press("Back")
        XCTAssertEqual(shown(view), ["Report"])
        let list = try XCTUnwrap(view.scrollViews.first)
        let top = row * 60 - list.contentOffset.y
        XCTAssertGreaterThanOrEqual(top, 0)
        XCTAssertLessThanOrEqual(top + row, list.bounds.height)
    }
}
