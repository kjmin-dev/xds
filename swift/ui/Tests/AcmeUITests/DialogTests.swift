import SwiftUI
import XCTest

@testable import AcmeUI

/// How a person leaves an `AcmeDialog`.
@MainActor
final class DialogTests: XCTestCase {
    // behavior: Dialog.staysOnPressOutside
    func testATapOutsideClosesItUnlessItIsToldToStay() throws {
        for stays in [false, true] {
            var closed = 0
            // As its presenter shows it: a test host has no app to present it in.
            let dialog = AcmeDialogOverlay(
                title: "Rename",
                dismissOnPressOutside: !stays,
                onClose: { closed += 1 },
                content: { Text("Inside") },
                actions: { EmptyView() }
            )
            // What the scrim's tap calls: a test cannot touch it, and assistive technology leaves
            // out what is behind the dialog.
            dialog.pressOutside()
            XCTAssertEqual(closed, stays ? 0 : 1)

            try HostedView(dialog).press("Close")
            XCTAssertEqual(closed, stays ? 1 : 2)
        }
    }

    func testOneThatMustBeAnsweredTakesNoTapOutside() {
        AcmeDialogOverlay(
            title: "Delete the report?",
            dismissible: false,
            onClose: { XCTFail("a tap outside closed it") },
            content: { EmptyView() },
            actions: { EmptyView() }
        )
        .pressOutside()
    }
}
