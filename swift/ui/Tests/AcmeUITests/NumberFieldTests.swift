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

    // behavior: NumberField.readsSeparators
    @MainActor
    func testASeparatorOfThousandsCountsOnlyWhereItGroupsThem() {
        for text in ["1,5", "3,14", "1,2345", "1234,567", ",500", "1,,000", "1.5,000", "1,"] {
            XCTAssertNil(AcmeNumberField.parse(text, locale: "en-US"), text)
        }
        XCTAssertNil(AcmeNumberField.parse("1.5", locale: "de-DE"))
        XCTAssertNil(AcmeNumberField.parse("1,2.3", locale: "de-DE"))
        XCTAssertNil(AcmeNumberField.parse("1 5", locale: "fr-FR"))
        XCTAssertEqual(AcmeNumberField.parse("1,500", locale: "en-US"), 1500)
        XCTAssertEqual(AcmeNumberField.parse("-12,345,678.25", locale: "en-US"), -12_345_678.25)
        XCTAssertEqual(AcmeNumberField.parse("1.234,5", locale: "de-DE"), 1234.5)
        // India groups by two above the thousands.
        XCTAssertEqual(AcmeNumberField.parse("12,34,567", locale: "en-IN"), 1_234_567)
        // What cannot be read leaves the value as it was.
        XCTAssertEqual(
            AcmeNumberField.resolveCommit("1,5", fallback: 1, min: 0, max: 10, locale: "en-US"), 1)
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
