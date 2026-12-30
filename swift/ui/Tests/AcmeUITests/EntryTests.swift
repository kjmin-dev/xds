import SwiftUI
import XCTest

@testable import AcmeUI

/// The components that take what a person enters, driven as assistive technology drives them.
@MainActor
final class EntryTests: XCTestCase {
    private let range = (min: "2026-03-10T09:30", max: "2026-03-20T17:00")

    // behavior: CopyButton.confirmsCopy
    func testCopyIsConfirmedForItsDurationFromTheLastPress() throws {
        var copied: [String] = []
        let hosted = HostedView(
            AcmeTheme {
                AcmeCopyButton(value: "abc", label: "Copy", copiedLabel: "Done", copiedDuration: 1200) {
                    copied.append($0)
                }
            })
        let face = CGRect(x: 100, y: 380, width: 190, height: 90)
        let before = hosted.image(of: face)
        try hosted.press("Copy")
        XCTAssertNil(hosted.element("Copy"))
        XCTAssertNotEqual(hosted.image(of: face), before, "the icon and the label")
        hosted.settle()
        let pressedAgain = Date()
        try hosted.press("Done")
        XCTAssertTrue(waits { hosted.element("Copy") != nil })
        XCTAssertGreaterThanOrEqual(
            Date().timeIntervalSince(pressedAgain), 1.2, "the second press starts the time over")
        XCTAssertEqual(copied, ["abc", "abc"])
    }

    private func day(_ day: Int) -> CalendarDate { CalendarDate(year: 2026, month: 3, day: day) }
    private let today = CalendarDate(year: 2026, month: 12, day: 23)

    // behavior: DateTimePicker.picksDateAndTime
    func testADayAndATimeChosenInEitherOrderAreOneLocalValue() {
        let first = DateTimeValue.choosing(day: day(12), in: "", min: nil, max: nil)
        XCTAssertEqual(first, "2026-03-12T09:00", "a day alone takes nine o'clock")
        let half = TimeOfDay(hour: 14, minute: 30)
        XCTAssertEqual(DateTimeValue.choosing(time: half, in: first, min: nil, max: nil), "2026-03-12T14:30")
        let alone = DateTimeValue.choosing(time: half, in: "", today: today, min: nil, max: nil)
        XCTAssertEqual(alone, "2026-12-23T14:30", "a time alone is today's")
        XCTAssertEqual(
            DateTimeValue.choosing(day: day(12), in: alone, min: nil, max: nil), "2026-03-12T14:30",
            "a day keeps the time")
        XCTAssertNil(DateTimeValue.parts("soon").day)
        XCTAssertNil(DateTimeValue.parts("2026-03-12T25:00").time)
    }

    // behavior: DateTimePicker.staysInRange
    func testWhatIsReportedIsNeverOutsideMinAndMax() {
        func choosing(_ number: Int, in raw: String) -> String {
            DateTimeValue.choosing(day: day(number), in: raw, min: range.min, max: range.max)
        }
        XCTAssertEqual(choosing(10, in: "2026-03-12T08:00"), "2026-03-10T09:30")
        XCTAssertEqual(choosing(20, in: "2026-03-12T18:00"), "2026-03-20T17:00")
        XCTAssertEqual(choosing(15, in: "2026-03-12T18:00"), "2026-03-15T18:00")
        XCTAssertEqual(
            DateTimeValue.choosing(
                time: TimeOfDay(hour: 8, minute: 0), in: "", today: today, min: range.min, max: range.max),
            "2026-03-20T17:00", "today is past the last day")
        XCTAssertEqual(
            DateTimeValue.choosing(day: day(20), in: "2026-03-12T23:30", min: "2026-03-10", max: "2026-03-20"),
            "2026-03-20T23:30", "a limit without a time is the whole of its day")
    }

    // behavior: DateTimePicker.keepsUnavailableDays
    func testATimeChosenFirstIsOfTheFirstDayThatCanBeChosen() {
        func first(_ number: Int, min: String? = nil, max: String? = nil) -> CalendarDate? {
            DateTimeValue.firstDay(
                today: day(number), min: min, max: max,
                isDateUnavailable: { [self.day(18), self.day(19)].contains($0) })
        }
        XCTAssertEqual(first(17), day(17))
        XCTAssertEqual(first(18), day(20))
        XCTAssertEqual(first(1, min: "2026-03-18T10:00"), day(20), "from the first day there is")
        XCTAssertNil(first(18, max: "2026-03-19T10:00"), "and not past the last")
        XCTAssertEqual(
            first(28, max: "2026-03-12T10:00"), day(28), "today, which the last moment then holds")
        XCTAssertNil(
            DateTimeValue.firstDay(today: day(18), min: nil, max: nil, isDateUnavailable: { _ in true }))
        XCTAssertEqual(
            DateTimeValue.firstDay(today: day(18), min: nil, max: nil, isDateUnavailable: nil), day(18))
    }

    func testTheTimesAreLimitedOnTheFirstAndTheLastDayAlone() {
        let (midnight, end) = (TimeOfDay(hour: 0, minute: 0), TimeOfDay(hour: 23, minute: 59))
        func times(_ day: CalendarDate?) -> [TimeOfDay] {
            let times = DateTimeValue.times(on: day, min: range.min, max: range.max)
            return [times.first, times.last]
        }
        XCTAssertEqual(times(day(10)), [TimeOfDay(hour: 9, minute: 30), end])
        XCTAssertEqual(times(day(20)), [midnight, TimeOfDay(hour: 17, minute: 0)])
        XCTAssertEqual(times(day(15)), [midnight, end])
        XCTAssertEqual(times(nil), [midnight, end])
    }

    // behavior: DateTimePicker.hourCycle
    func testUse24HourShowsTheTimeOnA24HourClock() {
        for (use24Hour, time) in [(true, "14:30"), (false, "2:30 PM")] {
            let hosted = HostedView(
                AcmeTheme {
                    AcmeDateTimePicker(label: "Start", value: "2026-03-12T14:30", use24Hour: use24Hour)
                }
                .environment(\.locale, Locale(identifier: "en_US")))
            XCTAssertTrue(
                hosted.elements.compactMap(\.accessibilityValue).contains(time), "use24Hour: \(use24Hour)")
        }
    }

    private final class Kept: ObservableObject {
        @Published var value: String?
        var cleared = 0
    }

    private struct PickerOnScreen: View {
        @ObservedObject var kept: Kept
        let byTheApp: Bool

        var body: some View {
            AcmeTheme {
                AcmeDateTimePicker(
                    label: "Start", value: byTheApp ? kept.value : nil, min: "2026-03-10T00:00",
                    max: "2026-03-20T23:30", use24Hour: true, clearable: true,
                    onValueChange: { kept.value = $0 },
                    onClear: {
                        kept.cleared += 1
                        kept.value = nil
                    })
            }
        }
    }

    // behavior: DateTimePicker.clears
    func testOneControlTakesTheDayAndTheTimeAway() throws {
        for byTheApp in [true, false] {
            let kept = Kept()
            let hosted = HostedView(PickerOnScreen(kept: kept, byTheApp: byTheApp))
            let values = { hosted.elements.compactMap(\.accessibilityValue) }
            XCTAssertNil(hosted.element("Clear Start date"))
            // A day, since what a scroll view holds, as the rows of the times, is out of reach here.
            let field = try XCTUnwrap(
                hosted.elements.first {
                    $0.accessibilityLabel == "Start date" && $0.accessibilityTraits.contains(.button)
                })
            XCTAssertTrue(field.accessibilityActivate())
            hosted.settle()
            let day = CalendarDate(year: 2026, month: 3, day: 12).formattedMedium(locale: .current)
            try hosted.overlay().press(day)
            hosted.settle()
            XCTAssertEqual(kept.value, "2026-03-12T09:00")
            XCTAssertTrue(waits { values().contains("09:00") && values().contains(day) })
            XCTAssertNil(hosted.element("Clear Start time"), "one control, in the field of the day")
            try hosted.press("Clear Start date")
            XCTAssertEqual(kept.cleared, 1)
            XCTAssertNil(hosted.element("Clear Start date"))
            XCTAssertFalse(values().contains("09:00"), "kept by the app: \(byTheApp)")
            XCTAssertFalse(values().contains(day), "kept by the app: \(byTheApp)")
        }
        let disabled = HostedView(
            AcmeTheme {
                AcmeDateTimePicker(
                    label: "Start", value: "2026-03-12T14:30", disabled: true, clearable: true)
            })
        XCTAssertNil(disabled.element("Clear Start date"))
    }

    func testATimeIsOnTheClockOfItsLocale() {
        let time = TimeOfDay(hour: 14, minute: 5)
        XCTAssertEqual(time.formatted(locale: Locale(identifier: "en_US")), "2:05 PM")
        XCTAssertEqual(time.formatted(locale: Locale(identifier: "en_GB")), "14:05")
        XCTAssertEqual(time.formatted(locale: Locale(identifier: "de_DE")), "14:05")
        XCTAssertEqual(time.formatted(locale: Locale(identifier: "ko_KR")), "오후 2:05")
    }

    // behavior: TagInput.addsTyped
    func testWhatIsTypedBecomesATagOnceAndUpToTheLimit() {
        let rules = TagRules(maxTags: 2, allowDuplicates: false)
        XCTAssertEqual(rules.adding(" Go ", to: ["Swift"]), ["Swift", "Go"])
        XCTAssertNil(rules.adding("swift", to: ["Swift"]), "the same tag in another case")
        XCTAssertNil(rules.adding("Zig", to: ["Swift", "Go"]))
        XCTAssertNil(rules.adding("  ", to: []))
        XCTAssertEqual(
            TagRules(maxTags: nil, allowDuplicates: true).adding("swift", to: ["Swift"]), ["Swift", "swift"])
    }

    // behavior: TagInput.suggests
    func testTheSuggestionsShowWithTheFocusAndOneIsAdded() throws {
        var tags: [[String]] = []
        let hosted = HostedView(
            AcmeTheme {
                AcmeTagInput(
                    label: "Skills", defaultValues: ["Swift"],
                    suggestions: ["Swift", "React", "React Native", "Flutter"], maxTags: 3,
                    onValuesChange: { tags.append($0) })
            })
        XCTAssertNil(hosted.element("React"), "only while the field has the focus")
        let fields: [UITextField] = hosted.views()
        let field = try XCTUnwrap(fields.first)
        XCTAssertTrue(field.becomeFirstResponder())
        hosted.settle()
        XCTAssertNotNil(hosted.element("React"))
        XCTAssertNil(hosted.element("Swift"), "without the tags there are")
        try hosted.press("React Native")
        XCTAssertEqual(tags, [["Swift", "React Native"]])
        XCTAssertTrue(field.isFirstResponder)
        XCTAssertNil(hosted.element("React Native"))
        try hosted.press("Flutter")
        XCTAssertEqual(tags.last, ["Swift", "React Native", "Flutter"])
        XCTAssertNil(hosted.element("React"), "the field is full")
    }

    func testTheSuggestionsHoldWhatIsTyped() {
        let known = ["React", "React Native", "Swift"]
        let rules = TagRules(maxTags: nil, allowDuplicates: false)
        XCTAssertEqual(rules.suggestions(known, typed: "", tags: []), known)
        XCTAssertEqual(rules.suggestions(known, typed: " NAT ", tags: []), ["React Native"])
        XCTAssertEqual(rules.suggestions(known, typed: "rea", tags: ["react"]), ["React Native"])
        XCTAssertEqual(
            TagRules(maxTags: nil, allowDuplicates: true).suggestions(known, typed: "rea", tags: ["react"]),
            ["React", "React Native"])
        XCTAssertEqual(TagRules(maxTags: 1, allowDuplicates: false).suggestions(known, typed: "", tags: ["a"]), [])
    }

    // behavior: Table.selectsRows
    func testARowAndAllTheRowsShownAreSelectedAndLetGo() {
        XCTAssertEqual(AcmeTable.toggling("1", in: ["9"]), ["9", "1"])
        XCTAssertEqual(AcmeTable.toggling("1", in: ["9", "1"]), ["9"])
        let shown = ["1", "2", "3"]
        XCTAssertEqual(AcmeTable.togglingAll(shown, in: ["9", "2"]), ["9", "2", "1", "3"])
        XCTAssertEqual(AcmeTable.togglingAll(shown, in: ["9", "2", "1", "3"]), ["9"])
        XCTAssertEqual(AcmeTable.togglingAll([], in: ["9"]), ["9"])
    }

    // behavior: Table.paginates
    func testATableShowsAPageOfItsRowsAndGoesToAnother() throws {
        var pages: [Int] = []
        func table(page: Int? = nil, totalRows: Int? = nil) -> HostedView {
            HostedView(
                AcmeTheme {
                    AcmeTable(
                        label: "People",
                        columns: [TableColumn(key: "name", title: "Name")],
                        rows: (1...(totalRows == nil ? 5 : 2)).map { TableRow(id: "\($0)", cells: ["name": "Row \($0)"]) },
                        page: page, pageSize: 2, totalRows: totalRows,
                        onPageChange: { pages.append($0) })
                })
        }
        // What a scroll view holds is out of reach here, so the rows are compared as drawn.
        func rows(_ hosted: HostedView) throws -> Data? {
            let scroll = try XCTUnwrap(hosted.scrollViews.first)
            let frame = scroll.convert(scroll.bounds, to: hosted.window)
            return hosted.image(of: CGRect(x: frame.minX + 4, y: frame.minY + 60, width: 120, height: 30))
        }
        let own = table()
        let first = try rows(own)
        try own.press("Next page")
        XCTAssertEqual(pages, [2])
        XCTAssertNotEqual(try rows(own), first, "it keeps the page itself unless the app does")
        try own.press("Previous page")
        XCTAssertEqual(try rows(own), first)

        let held = table(page: 1)
        XCTAssertEqual(try rows(held), first)
        try held.press("Next page")
        XCTAssertEqual(try rows(held), first, "the app holds the page")

        let server = table(page: 3, totalRows: 9)
        XCTAssertEqual(try rows(server), first, "the app brings the rows of the page")
        try server.press("Next page")
        XCTAssertEqual(pages.last, 4)
    }
}
