import Foundation

/// A timezone-independent Gregorian calendar date (`year`, `month` 1...12, `day` 1...31).
/// Keeps date pickers free of timezone drift and external dependencies.
public struct CalendarDate: Sendable, Equatable, Hashable, Comparable, Identifiable {
    public let year: Int
    public let month: Int
    public let day: Int

    public var id: String { isoString }

    public init(year: Int, month: Int, day: Int) {
        self.year = year
        self.month = max(1, min(12, month))
        self.day = max(1, min(Self.daysInMonth(year: year, month: self.month), day))
    }

    public init(date: Date, calendar: Calendar = Calendar(identifier: .gregorian)) {
        let comps = calendar.dateComponents([.year, .month, .day], from: date)
        self.init(year: comps.year ?? 2026, month: comps.month ?? 1, day: comps.day ?? 1)
    }

    public static var today: CalendarDate {
        CalendarDate(date: Date())
    }

    public static func < (lhs: CalendarDate, rhs: CalendarDate) -> Bool {
        if lhs.year != rhs.year { return lhs.year < rhs.year }
        if lhs.month != rhs.month { return lhs.month < rhs.month }
        return lhs.day < rhs.day
    }

    public var isoString: String {
        String(format: "%04d-%02d-%02d", year, month, day)
    }

    public var formattedMedium: String {
        formattedMedium(locale: .autoupdatingCurrent)
    }

    public func formattedMedium(locale: Locale) -> String {
        let components = DateComponents(year: year, month: month, day: day)
        guard let date = Self.gregorian.date(from: components) else {
            return isoString
        }
        return date.formatted(Self.formatStyle(locale: locale).year().month(.abbreviated).day())
    }

    public func addingMonths(_ offset: Int) -> CalendarDate {
        let totalMonths = (year * 12 + (month - 1)) + offset
        let newYear = totalMonths >= 0 ? totalMonths / 12 : (totalMonths - 11) / 12
        let newMonth = ((totalMonths % 12) + 12) % 12 + 1
        return CalendarDate(year: newYear, month: newMonth, day: 1)
    }

    /// Counts the months, so that they can be compared and told apart without their names.
    var monthNumber: Int { year * 12 + month }

    /// The day held between two bounds, which may each be missing.
    func clamped(min: CalendarDate?, max: CalendarDate?) -> CalendarDate {
        if let min, self < min { return min }
        if let max, self > max { return max }
        return self
    }

    public func days(until other: CalendarDate) -> Int {
        guard
            let a = Self.gregorian.date(from: DateComponents(year: year, month: month, day: day)),
            let b = Self.gregorian.date(
                from: DateComponents(year: other.year, month: other.month, day: other.day))
        else { return 0 }
        return Self.gregorian.dateComponents([.day], from: a, to: b).day ?? 0
    }

    public static func daysInMonth(year: Int, month: Int) -> Int {
        switch month {
        case 1, 3, 5, 7, 8, 10, 12: return 31
        case 4, 6, 9, 11: return 30
        case 2:
            let isLeap = (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0)
            return isLeap ? 29 : 28
        default:
            return 30
        }
    }

    /// Zero-based weekday index (0 = Sunday ... 6 = Saturday) for the first day of the month.
    public static func firstWeekdayOffset(year: Int, month: Int) -> Int {
        // Sakamoto's algorithm for Gregorian calendar day-of-week (0 = Sunday ... 6 = Saturday).
        let offsets = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4]
        let clampedMonth = max(1, min(12, month))
        let y = clampedMonth < 3 ? year - 1 : year
        let raw = (y + y / 4 - y / 100 + y / 400 + offsets[clampedMonth - 1] + 1) % 7
        return raw < 0 ? raw + 7 : raw
    }

    public static func monthTitle(
        year: Int,
        month: Int,
        locale: Locale = .autoupdatingCurrent
    ) -> String {
        CalendarTextCache.shared.monthTitle(year: year, month: month, locale: locale) {
            let components = DateComponents(year: year, month: month, day: 1)
            guard let date = gregorian.date(from: components) else { return "\(year)-\(month)" }
            return date.formatted(formatStyle(locale: locale).year().month(.wide))
        }
    }

    public static var weekdaySymbols: [String] {
        weekdaySymbols(locale: .autoupdatingCurrent)
    }

    /// The narrow names of the weekdays, from Sunday.
    public static func weekdaySymbols(locale: Locale) -> [String] {
        CalendarTextCache.shared.weekdaySymbols(locale: locale) {
            var calendar = gregorian
            calendar.locale = locale
            return calendar.veryShortStandaloneWeekdaySymbols
        }
    }

    /// Formats in the time zone the dates are made in. In the device's own, midnight GMT is still
    /// the day before, and for the first of a month the month before, west of Greenwich.
    private static func formatStyle(locale: Locale) -> Date.FormatStyle {
        Date.FormatStyle(locale: locale, calendar: gregorian, timeZone: gregorian.timeZone)
    }

    private static let gregorian: Calendar = {
        var cal = Calendar(identifier: .gregorian)
        cal.locale = Locale(identifier: "en_US_POSIX")
        cal.timeZone = TimeZone(secondsFromGMT: 0) ?? .gmt
        return cal
    }()
}

private final class CalendarTextCache: @unchecked Sendable {
    static let shared = CalendarTextCache()

    /// Holds the locale's identifier, not the `Locale`: an autoupdating one stays equal to itself
    /// when the user changes the language or the region.
    private struct MonthKey: Hashable {
        let year: Int
        let month: Int
        let locale: String
    }

    private let lock = NSLock()
    private var titles: [MonthKey: String] = [:]
    private var weekdays: [String: [String]] = [:]

    func monthTitle(year: Int, month: Int, locale: Locale, make: () -> String) -> String {
        let key = MonthKey(year: year, month: month, locale: locale.identifier)
        lock.lock()
        if let cached = titles[key] {
            lock.unlock()
            return cached
        }
        lock.unlock()

        let title = make()

        lock.lock()
        titles[key] = title
        lock.unlock()
        return title
    }

    func weekdaySymbols(locale: Locale, make: () -> [String]) -> [String] {
        let key = locale.identifier
        lock.lock()
        if let cached = weekdays[key] {
            lock.unlock()
            return cached
        }
        lock.unlock()

        let symbols = make()

        lock.lock()
        weekdays[key] = symbols
        lock.unlock()
        return symbols
    }
}

/// An inclusive range of two calendar dates (`start <= end`).
public struct CalendarDateRange: Sendable, Equatable, Hashable {
    public let start: CalendarDate
    public let end: CalendarDate

    public init(start: CalendarDate, end: CalendarDate) {
        if start <= end {
            self.start = start
            self.end = end
        } else {
            self.start = end
            self.end = start
        }
    }

    public var dayCount: Int {
        start.days(until: end) + 1
    }

    public var formatted: String {
        formatted(locale: .autoupdatingCurrent)
    }

    public func formatted(locale: Locale) -> String {
        "\(start.formattedMedium(locale: locale)) – \(end.formattedMedium(locale: locale))"
    }
}

/// The days a DateRangePicker's sheet shows chosen: none, a start until its end is chosen, or both.
/// A press on a day means the same as on the other clients.
struct DateRangeDraft: Equatable {
    private(set) var start: CalendarDate?
    private(set) var end: CalendarDate?

    init(_ range: CalendarDateRange? = nil) {
        start = range?.start
        end = range?.end
    }

    private init(startingOn day: CalendarDate) {
        start = day
    }

    /// Whether the end of the range is still to be chosen.
    var isOpen: Bool { start != nil && end == nil }

    /// Whether `day` can neither end the range nor start another. The length counts the days from
    /// the start to the end, which are the nights of a stay.
    func refuses(_ day: CalendarDate, minLength: Int?, maxLength: Int?) -> Bool {
        guard let start, isOpen, day >= start else { return false }
        let length = start.days(until: day)
        return length < minLength ?? 0 || length > maxLength ?? .max
    }

    /// Takes a press on `day`, and returns the range if the day ends it. Over a whole range the day
    /// starts another, and before the start it starts again from there.
    mutating func press(
        _ day: CalendarDate, minLength: Int?, maxLength: Int?
    ) -> CalendarDateRange? {
        guard !refuses(day, minLength: minLength, maxLength: maxLength) else { return nil }
        guard let start, isOpen, day >= start else {
            self = DateRangeDraft(startingOn: day)
            return nil
        }
        end = day
        return CalendarDateRange(start: start, end: day)
    }
}

extension CalendarDate {
    /// The months a DateRangePicker's sheet lists: from the one of `min` to the one of `max`.
    /// Without `min` they start a year before `opening`, and without `max` they end two years
    /// after it.
    static func months(
        min: CalendarDate?, max: CalendarDate?, opening: CalendarDate
    ) -> [CalendarDate] {
        let first = min?.monthNumber ?? opening.monthNumber - 12
        let last = max?.monthNumber ?? opening.monthNumber + 24
        // Bounds the wrong way round have no month between them, and an empty list says nothing.
        guard first <= last else { return [opening] }
        return (first...last).map { opening.addingMonths($0 - opening.monthNumber) }
    }
}

/// A wall-clock time of day (`hour` 0...23, `minute` 0...59).
public struct TimeOfDay: Sendable, Equatable, Hashable, Comparable, Identifiable {
    public let hour: Int
    public let minute: Int

    public var id: Int { totalMinutes }

    public var totalMinutes: Int { hour * 60 + minute }

    public init(hour: Int, minute: Int) {
        self.hour = max(0, min(23, hour))
        self.minute = max(0, min(59, minute))
    }

    public init(totalMinutes: Int) {
        let clamped = max(0, min(23 * 60 + 59, totalMinutes))
        self.hour = clamped / 60
        self.minute = clamped % 60
    }

    public static func < (lhs: TimeOfDay, rhs: TimeOfDay) -> Bool {
        lhs.totalMinutes < rhs.totalMinutes
    }

    public var formatted24: String {
        String(format: "%02d:%02d", hour, minute)
    }

    public var formatted12: String {
        let period = hour < 12 ? "AM" : "PM"
        let displayHour = hour % 12 == 0 ? 12 : hour % 12
        return String(format: "%d:%02d %@", displayHour, minute, period)
    }

    /// The time on the clock of the locale: "9:30 AM", "09:30".
    public func formatted(locale: Locale) -> String {
        switch locale.hourCycle {
        case .zeroToTwentyThree, .oneToTwentyFour:
            return formatted24
        default:
            guard locale.language.languageCode != .english else { return formatted12 }
            // The hours and minutes of a day without a change of clocks, in its own time zone.
            var style = Date.FormatStyle(date: .omitted, time: .shortened, locale: locale)
            style.timeZone = .gmt
            return Date(timeIntervalSinceReferenceDate: Double(totalMinutes) * 60).formatted(style)
        }
    }

    /// Generates selectable times from `min` through `max` separated by `step` minutes.
    public static func steps(
        min: TimeOfDay = TimeOfDay(hour: 0, minute: 0),
        max: TimeOfDay = TimeOfDay(hour: 23, minute: 59),
        step: Int = 30
    ) -> [TimeOfDay] {
        let strideMinutes = Swift.max(1, step)
        let start = min.totalMinutes
        let end = max.totalMinutes
        guard start <= end else { return [] }
        var result: [TimeOfDay] = []
        var current = start
        while current <= end {
            result.append(TimeOfDay(totalMinutes: current))
            current += strideMinutes
        }
        return result
    }
}
