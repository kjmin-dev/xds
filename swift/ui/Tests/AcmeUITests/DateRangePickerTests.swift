import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

@MainActor
final class DateRangePickerTests: XCTestCase {
    private final class Stay: ObservableObject {
        @Published var value: CalendarDateRange?
    }

    private struct PickerOnScreen: View {
        @ObservedObject var stay: Stay
        let min: CalendarDate?
        let max: CalendarDate?
        let today: CalendarDate

        var body: some View {
            AcmeTheme(colorScheme: .light) {
                AcmeDateRangePicker(
                    label: "Stay", value: $stay.value, min: min, max: max, today: today)
            }
        }
    }

    private let today = CalendarDate(year: 2026, month: 12, day: 10)

    private func date(_ year: Int, _ month: Int, _ day: Int) -> CalendarDate {
        CalendarDate(year: year, month: month, day: day)
    }

    /// Opens the picker with a press on its field, and returns its sheet and the page around it.
    private func open(
        _ value: CalendarDateRange? = nil, min: CalendarDate? = nil, max: CalendarDate? = nil
    ) throws -> (sheet: HostedView, page: HostedView, stay: Stay) {
        let stay = Stay()
        stay.value = value
        let page = HostedView(PickerOnScreen(stay: stay, min: min, max: max, today: today))
        let field = try XCTUnwrap(
            page.elements.first { $0.accessibilityTraits.contains(.button) }, "no field")
        XCTAssertTrue(field.accessibilityActivate())
        page.settle()
        return (try page.overlay(), page, stay)
    }

    /// The end of the list at its top or its bottom. The months come in as they are scrolled to,
    /// and the list learns their heights with that.
    private func scroll(_ hosted: HostedView, toEnd: Bool) throws {
        let list = try XCTUnwrap(hosted.scrollViews.first, "no months")
        for _ in 0..<4 {
            if toEnd {
                hosted.scrollToEnd(list)
            } else {
                list.setContentOffset(.zero, animated: false)
                hosted.settle()
            }
        }
    }

    /// The months in sight, drawn. What a list scrolls is told to VoiceOver itself alone, so a
    /// test cannot ask for the days in it, and looks at them.
    private func picture(_ hosted: HostedView) throws -> Pixels {
        let list = try XCTUnwrap(hosted.scrollViews.first, "no months")
        let frame = list.convert(list.bounds, to: hosted.window)
        return try XCTUnwrap(hosted.image(of: frame).flatMap(Pixels.init))
    }

    /// Whether the list shows what one of `month` and the one beside it shows, from its top or, at
    /// the end, from its bottom.
    private func shows(
        _ month: CalendarDate, _ hosted: HostedView, atEnd: Bool = false,
        value: CalendarDateRange? = nil, min: CalendarDate? = nil, max: CalendarDate? = nil
    ) throws -> Bool {
        let months = atEnd ? [month.addingMonths(-1), month] : [month, month.addingMonths(1)]
        let alone = HostedView(
            AcmeTheme(colorScheme: .light) {
                AcmeBottomSheetOverlay(title: "Stay", onDismiss: {}) {
                    AcmeDateRangeCalendarContent(
                        months: months, start: value?.start, end: value?.end, today: self.today,
                        min: min, max: max, onSelectDay: { _ in }, onDone: {})
                }
            })
        if atEnd { try scroll(alone, toEnd: true) }
        let wanted = try picture(alone)
        // The list takes a few frames to find a month that is years away.
        return waits(upTo: 10) {
            hosted.settle(0.05)
            return (try? picture(hosted).apart(from: wanted)).map { $0 < 100 } ?? false
        }
    }

    // behavior: DateRangePicker.reachesEveryMonth
    func testEveryMonthFromMinToMaxCanBeReached() throws {
        let (min, max) = (date(2020, 1, 15), date(2026, 12, 20))
        let sheet = try open(min: min, max: max).sheet
        XCTAssertTrue(try shows(date(2026, 12, 1), sheet, atEnd: true, min: min, max: max))
        try scroll(sheet, toEnd: false)
        XCTAssertTrue(try shows(date(2020, 1, 1), sheet, min: min, max: max))
        try scroll(sheet, toEnd: true)
        XCTAssertTrue(try shows(date(2026, 12, 1), sheet, atEnd: true, min: min, max: max))
    }

    // behavior: DateRangePicker.reachesEveryMonth
    func testWithoutBoundsItGoesFromAYearBeforeToTwoYearsAfter() throws {
        let sheet = try open().sheet
        try scroll(sheet, toEnd: false)
        XCTAssertTrue(try shows(date(2025, 12, 1), sheet))
        try scroll(sheet, toEnd: true)
        XCTAssertTrue(try shows(date(2028, 12, 1), sheet, atEnd: true))
    }

    // behavior: DateRangePicker.opensOnTheStart
    func testItOpensOnTheStartOrOnTodayOrOnTheNearestBound() throws {
        let stay = CalendarDateRange(start: date(2024, 3, 10), end: date(2024, 8, 2))
        let (first, last) = (date(1950, 1, 1), date(2099, 12, 31))
        for (value, min, max, month) in [
            (stay, nil, nil, date(2024, 3, 1)),
            (stay, first, last, date(2024, 3, 1)),
            (nil, nil, nil, date(2026, 12, 1)),
            (nil, first, last, date(2026, 12, 1)),
            (nil, date(2030, 5, 20), nil, date(2030, 5, 1)),
        ] as [(CalendarDateRange?, CalendarDate?, CalendarDate?, CalendarDate)] {
            let sheet = try open(value, min: min, max: max).sheet
            XCTAssertTrue(
                try shows(month, sheet, value: value, min: min, max: max),
                "\(month.isoString) from \(min?.isoString ?? "-") to \(max?.isoString ?? "-")")
        }
        // Today is after the last month, which is then at the end of the list.
        let past = try open(max: date(2024, 5, 20)).sheet
        XCTAssertTrue(try shows(date(2024, 5, 1), past, atEnd: true, max: date(2024, 5, 20)))
    }

    func testAWideRangeDrawsOnlyTheMonthsNearTheOnesInSight() throws {
        let sheet = try open(min: date(1900, 1, 1), max: date(2100, 12, 31)).sheet
        XCTAssertLessThan(sheet.leaves().count, 1000)
    }

    func testTheMonthsStayWhereTheyAreAsTheValueChanges() throws {
        let stay = CalendarDateRange(start: date(2024, 3, 10), end: date(2024, 3, 12))
        let (sheet, page, app) = try open(stay)
        app.value = CalendarDateRange(start: date(2024, 4, 20), end: date(2024, 4, 22))
        page.settle()
        sheet.settle()
        XCTAssertTrue(try shows(date(2024, 3, 1), sheet, value: stay))
    }

    /// The days of a month as the sheet draws them, out of the list they scroll in, whose elements
    /// a test cannot press.
    private struct Days: View {
        let minLength: Int?
        let maxLength: Int?
        let isDateUnavailable: ((CalendarDate) -> Bool)?
        let onChange: (CalendarDateRange) -> Void
        @State private var draft = DateRangeDraft()

        var body: some View {
            let unavailable = isDateUnavailable.map {
                UnavailableDays(after: draft, isUnavailable: $0)
            }
            AcmeTheme {
                PickerMonthGrid(
                    year: 2026, month: 12, today: .today,
                    rangeStart: draft.start, rangeEnd: draft.end,
                    minDate: nil, maxDate: nil, showMonthTitle: false,
                    refuses: {
                        draft.refuses(
                            $0, minLength: minLength, maxLength: maxLength,
                            unavailable: unavailable)
                    }
                ) {
                    draft.press(
                        $0, minLength: minLength, maxLength: maxLength, unavailable: unavailable
                    ).map(onChange)
                }
            }
            .environment(\.locale, Locale(identifier: "en_US"))
        }
    }

    private final class Chosen {
        var ranges: [CalendarDateRange] = []
    }

    private func days(
        minLength: Int? = nil, maxLength: Int? = nil,
        isDateUnavailable: ((CalendarDate) -> Bool)? = nil
    ) -> (HostedView, Chosen) {
        let chosen = Chosen()
        return (
            HostedView(
                Days(
                    minLength: minLength, maxLength: maxLength, isDateUnavailable: isDateUnavailable
                ) { chosen.ranges.append($0) }),
            chosen
        )
    }

    private func refused(_ hosted: HostedView, _ days: ClosedRange<Int>) throws -> [Int] {
        try days.filter {
            try XCTUnwrap(hosted.element("Dec \($0), 2026"))
                .accessibilityTraits.contains(.notEnabled)
        }
    }

    private func range(_ start: Int, _ end: Int) -> CalendarDateRange {
        CalendarDateRange(start: date(2026, 12, start), end: date(2026, 12, end))
    }

    // behavior: DateRangePicker.countsDaysFromTheStart
    func testTheLengthsCountTheDaysTheEndIsAfterTheStart() throws {
        let (nights, stay) = days(minLength: 1, maxLength: 7)
        try nights.press("Dec 10, 2026")
        // The same day is a stay of no night, and the 18th one of eight.
        XCTAssertEqual(try refused(nights, 1...31), [10] + Array(18...31))
        try nights.press("Dec 17, 2026")
        XCTAssertEqual(stay.ranges, [range(10, 17)])
        // Over a whole range every day starts another.
        XCTAssertEqual(try refused(nights, 1...31), [])

        let (free, day) = days()
        try free.press("Dec 10, 2026")
        try free.press("Dec 10, 2026")
        XCTAssertEqual(day.ranges, [range(10, 10)])
    }

    // behavior: DateRangePicker.restartsBeforeTheStart
    func testADayBeforeTheStartStartsAgainFromThere() throws {
        let (hosted, stay) = days()
        try hosted.press("Dec 15, 2026")
        try hosted.press("Dec 9, 2026")
        XCTAssertEqual(stay.ranges, [])
        try hosted.press("Dec 12, 2026")
        XCTAssertEqual(stay.ranges, [range(9, 12)])
    }

    // behavior: DateRangePicker.keepsUnavailableDays
    func testNoRangeHoldsADayThatIsUnavailable() throws {
        let (hosted, stay) = days(isDateUnavailable: { $0.day == 18 })
        XCTAssertEqual(try refused(hosted, 1...31), [18])
        try hosted.press("Dec 16, 2026")
        XCTAssertEqual(try refused(hosted, 1...31), Array(18...31))
        try hosted.press("Dec 17, 2026")
        XCTAssertEqual(stay.ranges, [range(16, 17)])

        var draft = DateRangeDraft()
        XCTAssertNil(draft.press(date(2026, 12, 20), minLength: nil, maxLength: nil))
        var asked: [Int] = []
        let booked = UnavailableDays(after: draft) {
            asked.append($0.day)
            return $0 == self.date(2027, 1, 2)
        }
        // Across the end of the year, and asked for once however many days ask what lies before.
        XCTAssertFalse(booked.lieBefore(date(2027, 1, 1)))
        XCTAssertTrue(booked.lieBefore(date(2027, 1, 2)))
        XCTAssertTrue(booked.lieBefore(date(2027, 3, 1)))
        XCTAssertEqual(asked, Array(21...31) + [1, 2])
    }

    func testBoundsTheWrongWayRoundStillShowAMonth() {
        let opening = date(2027, 5, 20)
        XCTAssertEqual(
            DateRangeDraft.months(min: opening, max: date(2025, 5, 20), opening: opening), [opening])
    }
}
