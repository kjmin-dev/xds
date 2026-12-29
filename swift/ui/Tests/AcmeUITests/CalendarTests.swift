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

    func testWeekdaySymbolsFollowTheLocaleAndStartOnTheDayItsWeeksDo() {
        XCTAssertEqual(
            CalendarDate.weekdaySymbols(locale: english), ["S", "M", "T", "W", "T", "F", "S"])
        XCTAssertEqual(
            CalendarDate.weekdaySymbols(locale: korean), ["일", "월", "화", "수", "목", "금", "토"])
        XCTAssertEqual(
            CalendarDate.weekdaySymbols(locale: french), ["L", "M", "M", "J", "V", "S", "D"])
        XCTAssertEqual(
            CalendarDate.weekdaySymbols(locale: Locale(identifier: "en_US@fw=mon")),
            ["M", "T", "W", "T", "F", "S", "S"], "the day the person set")
    }

    func testTheDaysAreUnderTheNamesOfTheirWeekdays() throws {
        // The first of March 2026 is a Sunday: the first column in the United States, and the
        // last one in France.
        for (locale, column) in [(english, 0), (french, 6)] {
            let view = HostedView(
                AcmeTheme {
                    AcmeCalendar(label: "Release", value: .constant(march(15)))
                }
                .environment(\.locale, locale)
            )
            let first = march(1).formattedMedium(locale: locale)
            let days = view.elements.filter { $0.accessibilityLabel?.contains("2026") == true }
            let left = days.map(\.accessibilityFrame.minX).min() ?? 0
            let day = try XCTUnwrap(view.element(first))
            let width = day.accessibilityFrame.width
            XCTAssertEqual(
                Int(((day.accessibilityFrame.minX - left) / width).rounded()), column, first)
        }
    }

    private func march(_ day: Int) -> CalendarDate { CalendarDate(year: 2026, month: 3, day: day) }

    /// The month a calendar shows, and which of its month buttons can be pressed.
    private func shown(_ view: HostedView) throws -> (title: String?, previous: Bool, next: Bool) {
        let enabled = { (label: String) in
            let button = try XCTUnwrap(view.element(label), label)
            return !button.accessibilityTraits.contains(.notEnabled)
        }
        let titles = view.elements.compactMap(\.accessibilityLabel)
        return (
            titles.first { $0.hasSuffix(" 2026") && !$0.contains(",") },
            try enabled("Previous month"), try enabled("Next month")
        )
    }

    func testACalendarOpensBetweenItsBoundsAndItsMonthButtonsStopAtThem() throws {
        let view = HostedView(
            AcmeTheme {
                AcmeCalendar(
                    label: "Release", value: .constant(nil), min: march(10),
                    max: CalendarDate(year: 2026, month: 4, day: 20),
                    today: CalendarDate(year: 2026, month: 12, day: 28))
            }
            .environment(\.locale, english)
        )
        var now = try shown(view)
        XCTAssertEqual(now.title, "April 2026", "the closest month to today")
        XCTAssertTrue(now.previous)
        XCTAssertFalse(now.next)
        try view.press("Previous month")
        now = try shown(view)
        XCTAssertEqual(now.title, "March 2026")
        XCTAssertFalse(now.previous)
        XCTAssertTrue(now.next)
    }

    // behavior: Calendar.keepsUnavailableDays
    // behavior: DatePicker.keepsUnavailableDays
    func testADayThatIsUnavailableIsDisabledAndCannotBeChosen() throws {
        final class Kept: ObservableObject {
            @Published var day: CalendarDate?
            init(_ day: CalendarDate) { self.day = day }
        }
        struct Screen: View {
            @ObservedObject var kept: Kept
            let inField: Bool

            var body: some View {
                AcmeTheme {
                    if inField {
                        AcmeDatePicker(
                            label: "Release", value: $kept.day, isDateUnavailable: { $0.day == 18 })
                    } else {
                        AcmeCalendar(
                            label: "Release", value: $kept.day, isDateUnavailable: { $0.day == 18 })
                    }
                }
                .environment(\.locale, Locale(identifier: "en_US"))
            }
        }
        for inField in [false, true] {
            let kept = Kept(march(17))
            let page = HostedView(Screen(kept: kept, inField: inField))
            var view = page
            if inField {
                let field = try XCTUnwrap(
                    page.elements.first { $0.accessibilityTraits.contains(.button) }, "no field")
                XCTAssertTrue(field.accessibilityActivate())
                page.settle()
                view = try page.overlay()
            }
            let disabled = try [17, 18, 19].map { day in
                try XCTUnwrap(view.element("Mar \(day), 2026"))
                    .accessibilityTraits.contains(.notEnabled)
            }
            XCTAssertEqual(disabled, [false, true, false], "in a field: \(inField)")
            try view.press("Mar 19, 2026")
            XCTAssertEqual(kept.day, march(19))
        }
    }

    func testADayIsHeldBetweenBounds() {
        let held = { (day: CalendarDate) in day.clamped(min: self.march(10), max: self.march(20)) }
        XCTAssertEqual(held(CalendarDate(year: 2026, month: 12, day: 28)), march(20))
        XCTAssertEqual(held(CalendarDate(year: 2020, month: 1, day: 1)), march(10))
        XCTAssertEqual(held(march(15)), march(15))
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
