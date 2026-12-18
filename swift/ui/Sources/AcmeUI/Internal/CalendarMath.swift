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
        let calendar = Self.gregorian
        guard let date = calendar.date(from: DateComponents(year: year, month: month, day: day)) else {
            return isoString
        }
        return date.formatted(.dateTime.year().month(.abbreviated).day())
    }

    public func addingMonths(_ offset: Int) -> CalendarDate {
        let totalMonths = (year * 12 + (month - 1)) + offset
        let newYear = totalMonths >= 0 ? totalMonths / 12 : (totalMonths - 11) / 12
        let newMonth = ((totalMonths % 12) + 12) % 12 + 1
        return CalendarDate(year: newYear, month: newMonth, day: 1)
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

    public static func monthTitle(year: Int, month: Int) -> String {
        CalendarTitleCache.shared.monthTitle(year: year, month: month, calendar: gregorian)
    }

    public static let weekdaySymbols: [String] = gregorian.veryShortWeekdaySymbols

    private static let gregorian: Calendar = {
        var cal = Calendar(identifier: .gregorian)
        cal.locale = Locale(identifier: "en_US_POSIX")
        cal.timeZone = TimeZone(secondsFromGMT: 0) ?? .gmt
        return cal
    }()
}

private final class CalendarTitleCache: @unchecked Sendable {
    static let shared = CalendarTitleCache()

    private let lock = NSLock()
    private var titles: [Int: String] = [:]

    func monthTitle(year: Int, month: Int, calendar: Calendar) -> String {
        let key = year * 16 + month
        lock.lock()
        if let cached = titles[key] {
            lock.unlock()
            return cached
        }
        lock.unlock()

        let title: String
        if let date = calendar.date(from: DateComponents(year: year, month: month, day: 1)) {
            title = date.formatted(.dateTime.year().month(.wide))
        } else {
            title = "\(year)-\(month)"
        }

        lock.lock()
        titles[key] = title
        lock.unlock()
        return title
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
        "\(start.formattedMedium) – \(end.formattedMedium)"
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
