import AcmeUI
import XCTest

final class ComponentTests: XCTestCase {
    func testEveryIconParsesIntoNonEmptyPaths() throws {
        XCTAssertGreaterThan(IconName.allCases.count, 100)
        for icon in IconName.allCases {
            XCTAssertFalse(icon.paths.isEmpty, "\(icon.rawValue) has no SVG paths")
            for data in icon.paths {
                let parsed = try SvgPathParser.parse(data)
                XCTAssertFalse(parsed.isEmpty, "\(icon.rawValue) produced an empty CGPath")
            }
        }
    }

    func testCalendarDateArithmeticAndFormatting() {
        let dec = CalendarDate(year: 2026, month: 12, day: 15)
        XCTAssertEqual(dec.isoString, "2026-12-15")
        XCTAssertEqual(dec.addingMonths(1), CalendarDate(year: 2027, month: 1, day: 1))
        XCTAssertEqual(dec.addingMonths(-1), CalendarDate(year: 2026, month: 11, day: 1))
        XCTAssertEqual(CalendarDate.daysInMonth(year: 2024, month: 2), 29)
        XCTAssertEqual(CalendarDate.daysInMonth(year: 2026, month: 2), 28)

        let range = CalendarDateRange(
            start: CalendarDate(year: 2026, month: 12, day: 19),
            end: CalendarDate(year: 2026, month: 12, day: 15)
        )
        XCTAssertEqual(range.start, CalendarDate(year: 2026, month: 12, day: 15))
        XCTAssertEqual(range.end, CalendarDate(year: 2026, month: 12, day: 19))
        XCTAssertEqual(range.dayCount, 5)
    }

    func testTimeOfDayStepsRespectBoundsAndInterval() {
        let steps = TimeOfDay.steps(
            min: TimeOfDay(hour: 9, minute: 0),
            max: TimeOfDay(hour: 11, minute: 0),
            step: 30
        )
        XCTAssertEqual(steps.count, 5)
        XCTAssertEqual(steps.first?.formatted24, "09:00")
        XCTAssertEqual(steps.last?.formatted24, "11:00")
        XCTAssertEqual(TimeOfDay(hour: 0, minute: 15).formatted12, "12:15 AM")
        XCTAssertEqual(TimeOfDay(hour: 13, minute: 5).formatted12, "1:05 PM")
    }
}
