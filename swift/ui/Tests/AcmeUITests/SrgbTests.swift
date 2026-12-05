import XCTest

@testable import AcmeUI

final class SrgbTests: XCTestCase {
  func testOpaqueSrgbVectors() {
    for hex in ["#000000", "#FFFFFF", "#FF0000", "#00FF00", "#0000FF", "#808080", "#12ABEF"] {
      XCTAssertEqual(PickerHsv.from(hex).hex, hex)
    }
    XCTAssertEqual(normalizedHex(" #aB0 "), "#AABB00")
    XCTAssertNil(normalizedHex("#1234"))
    XCTAssertNil(normalizedHex("#GG8800"))
    XCTAssertEqual(PickerHsv(h: .infinity, s: .nan, v: 2).hex, "#FFFFFF")
    XCTAssertEqual(PickerHsv(h: -120, s: 1, v: 1).hex, "#0000FF")
  }
}
