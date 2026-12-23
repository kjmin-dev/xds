import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

@MainActor
final class CalendarTests: XCTestCase {
    private let english = Locale(identifier: "en_US")
    private let korean = Locale(identifier: "ko_KR")
    private let french = Locale(identifier: "fr_FR")

    func testMonthTitleFollowsTheLocale() {
        XCTAssertEqual(CalendarDate.monthTitle(year: 2026, month: 3, locale: english), "March 2026")
        XCTAssertEqual(CalendarDate.monthTitle(year: 2026, month: 3, locale: korean), "2026년 3월")
        XCTAssertEqual(CalendarDate.monthTitle(year: 2026, month: 3, locale: french), "mars 2026")
        XCTAssertEqual(CalendarDate.monthTitle(year: 2026, month: 3, locale: english), "March 2026")
    }

    func testWeekdaySymbolsFollowTheLocaleAndStartOnSunday() {
        XCTAssertEqual(
            CalendarDate.weekdaySymbols(locale: english), ["S", "M", "T", "W", "T", "F", "S"])
        XCTAssertEqual(
            CalendarDate.weekdaySymbols(locale: korean), ["일", "월", "화", "수", "목", "금", "토"])
        XCTAssertEqual(
            CalendarDate.weekdaySymbols(locale: french), ["D", "L", "M", "M", "J", "V", "S"])
    }

    func testDatesAreNamedTheSameWestAndEastOfGreenwich() {
        let previous = ProcessInfo.processInfo.environment["TZ"]
        defer {
            if let previous { setenv("TZ", previous, 1) } else { unsetenv("TZ") }
            NSTimeZone.resetSystemTimeZone()
        }
        for (zone, year) in [("America/Los_Angeles", 2031), ("Pacific/Kiritimati", 2032)] {
            setenv("TZ", zone, 1)
            NSTimeZone.resetSystemTimeZone()
            XCTAssertEqual(TimeZone.current.identifier, zone)

            let first = CalendarDate(year: year, month: 3, day: 1)
            XCTAssertEqual(
                CalendarDate.monthTitle(year: year, month: 3, locale: english), "March \(year)")
            XCTAssertEqual(first.formattedMedium(locale: english), "Mar 1, \(year)")
            XCTAssertEqual(
                CalendarDateRange(start: first, end: first).formatted(locale: english),
                "Mar 1, \(year) – Mar 1, \(year)")
        }
    }
}
