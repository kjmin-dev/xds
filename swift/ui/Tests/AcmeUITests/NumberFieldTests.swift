import XCTest

@testable import AcmeUI

final class NumberFieldTests: XCTestCase {
    @MainActor
    func testLocaleParsingPreservesIncompleteInputAndRejectsJunk() {
        XCTAssertEqual(AcmeNumberField.parse("1,5", locale: "de-DE"), 1.5)
        XCTAssertEqual(AcmeNumberField.parse("-1.5", locale: "en-US"), -1.5)
        XCTAssertNil(AcmeNumberField.parse("-", locale: "en-US"))
        XCTAssertNil(AcmeNumberField.parse("12abc", locale: "en-US"))
        XCTAssertNil(AcmeNumberField.parse("Infinity", locale: "en-US"))
        XCTAssertEqual(AcmeNumberField.format(nil, locale: "en-US"), "")
        XCTAssertEqual(AcmeNumberField.format(1.5, locale: "de-DE"), "1,5")
    }
}
