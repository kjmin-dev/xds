import XCTest

@testable import AcmeUI

/// What Rating and ColorPicker tell a screen reader. SwiftUI builds its accessibility tree only
/// while an assistive technology runs, which a test host has none of, so these hold the values
/// the components hand to it.
final class InteractionTests: XCTestCase {
  func testRatingSaysItsValueOutOfItsStars() {
    XCTAssertEqual(AcmeRating.valueText(2.5, count: 5), "2.5 / 5")
    XCTAssertEqual(AcmeRating.valueText(3, count: 5), "3 / 5")
    XCTAssertEqual(AcmeRating.valueText(0, count: 10), "0 / 10")
  }

  func testColorPickerMarksOnlyTheSwatchItHolds() {
    XCTAssertTrue(AcmeColorPicker.isCurrent(swatch: "#fff", value: "#FFFFFF"))
    XCTAssertTrue(AcmeColorPicker.isCurrent(swatch: " #3366cc ", value: "#3366CC"))
    XCTAssertFalse(AcmeColorPicker.isCurrent(swatch: "#000", value: "#FFFFFF"))
    XCTAssertFalse(AcmeColorPicker.isCurrent(swatch: "#GGG", value: "#GGG"))
  }
}
