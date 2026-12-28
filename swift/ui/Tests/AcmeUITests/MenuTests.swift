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
}
