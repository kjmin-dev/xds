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

    @MainActor
    func testLocalizedDigitsSpaceGroupingNegativeZeroAndWhitespaceCommit() {
        let formatted = AcmeNumberField.format(123.5, locale: "ar-EG")
        XCTAssertEqual(AcmeNumberField.parse(formatted, locale: "ar-EG"), 123.5)
        XCTAssertEqual(AcmeNumberField.parse("١٢٣٫٥", locale: "ar-EG"), 123.5)

        XCTAssertEqual(AcmeNumberField.parse("1 234,5", locale: "fr-FR"), 1234.5)
        XCTAssertEqual(AcmeNumberField.parse("1\u{202F}234,5", locale: "fr-FR"), 1234.5)

        let zero = AcmeNumberField.parse("-0", locale: "en-US")
        XCTAssertEqual(zero, 0)
        XCTAssertEqual(zero?.sign, .plus)

        XCTAssertNil(
            AcmeNumberField.resolveCommit("   ", fallback: 5, min: 0, max: 10, locale: "en-US"))
        XCTAssertEqual(
            AcmeNumberField.resolveCommit(" 42 ", fallback: 5, min: 0, max: 10, locale: "en-US"),
            10)
    }
}
