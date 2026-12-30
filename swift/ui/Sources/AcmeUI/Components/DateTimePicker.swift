import SwiftUI

public enum DateTimePickerSize: String, Sendable, Equatable, Hashable, CaseIterable {
    case sm
    case md
}

/// A day and a time of a local `YYYY-MM-DDTHH:mm`, and how a choice changes them.
struct DateTimeValue: Equatable, Comparable {
    var day: CalendarDate
    var time: TimeOfDay

    /// The day and the time in `raw`, each `nil` where it is not one.
    static func parts(_ raw: String?) -> (day: CalendarDate?, time: TimeOfDay?) {
        let halves = (raw ?? "").split(separator: "T", maxSplits: 1, omittingEmptySubsequences: false)
        let day = halves.first.flatMap { half -> CalendarDate? in
            let numbers = half.split(separator: "-").compactMap { Int($0) }
            guard numbers.count == 3, half.count == 10,
                (1...12).contains(numbers[1]), (1...31).contains(numbers[2])
            else { return nil }
            return CalendarDate(year: numbers[0], month: numbers[1], day: numbers[2])
        }
        let time = halves.dropFirst().first.flatMap { half -> TimeOfDay? in
            let numbers = half.prefix(5).split(separator: ":").compactMap { Int($0) }
            guard numbers.count == 2, (0...23).contains(numbers[0]), (0...59).contains(numbers[1])
            else { return nil }
            return TimeOfDay(hour: numbers[0], minute: numbers[1])
        }
        return (day, time)
    }

    var raw: String {
        String(format: "%04d-%02d-%02dT", day.year, day.month, day.day) + time.formatted24
    }

    static func < (lhs: Self, rhs: Self) -> Bool {
        lhs.day == rhs.day ? lhs.time < rhs.time : lhs.day < rhs.day
    }

    /// Moved to the nearest moment `min` and `max` allow. A limit without a time takes its day
    /// whole.
    func within(min: String?, max: String?) -> Self {
        let (first, last) = (Self.parts(min), Self.parts(max))
        if let day = first.day {
            let start = Self(day: day, time: first.time ?? TimeOfDay(hour: 0, minute: 0))
            if self < start { return start }
        }
        if let day = last.day {
            let end = Self(day: day, time: last.time ?? TimeOfDay(hour: 23, minute: 59))
            if self > end { return end }
        }
        return self
    }

    /// The value once a day is chosen, which keeps the time there is, or takes nine o'clock.
    static func choosing(day: CalendarDate, in raw: String, min: String?, max: String?) -> String {
        Self(day: day, time: parts(raw).time ?? TimeOfDay(hour: 9, minute: 0))
            .within(min: min, max: max).raw
    }

    /// The value once a time is chosen, of the day there is, or of today.
    static func choosing(
        time: TimeOfDay, in raw: String, today: CalendarDate = .today, min: String?, max: String?
    ) -> String {
        Self(day: parts(raw).day ?? today, time: time).within(min: min, max: max).raw
    }

    /// The day that a time chosen first is of: `today`, which `min` and `max` then hold, or the
    /// first after it that can be chosen. Nil where there is none within a year, or up to `max`.
    static func firstDay(
        today: CalendarDate = .today, min: String?, max: String?,
        isDateUnavailable: ((CalendarDate) -> Bool)?
    ) -> CalendarDate? {
        let last = parts(max).day
        var day = today.clamped(min: parts(min).day, max: last)
        guard let isDateUnavailable, isDateUnavailable(day) else { return today }
        for _ in 1...366 {
            day = day.addingDay()
            if let last, day > last { return nil }
            if !isDateUnavailable(day) { return day }
        }
        return nil
    }

    /// The first and the last time to offer on `day`: those of `min` and `max` on their own days
    /// alone, and the whole of any other.
    static func times(on day: CalendarDate?, min: String?, max: String?) -> (first: TimeOfDay, last: TimeOfDay) {
        let (first, last) = (parts(min), parts(max))
        return (
            (day != nil && day == first.day ? first.time : nil) ?? TimeOfDay(hour: 0, minute: 0),
            (day != nil && day == last.day ? last.time : nil) ?? TimeOfDay(hour: 23, minute: 59)
        )
    }
}

/// Composes `AcmeDatePicker` and `AcmeTimePicker` to select an ISO `YYYY-MM-DDTHH:MM` value. On
/// the first and the last day the times end where `min` and `max` do, and what is reported is
/// never outside them. A day for which `isDateUnavailable` is true cannot be chosen, and a time
/// chosen first is of the first day from today on that can. `use24Hour` shows the times on a 24-hour clock in any locale. `clearable`
/// shows a control in the field of the day that takes the day and the time away and calls
/// `onClear`; a `value` that the app keeps is what the app then gives.
public struct AcmeDateTimePicker: View {
    private let label: String
    private let value: String?
    private let defaultValue: String
    private let min: String?
    private let max: String?
    private let isDateUnavailable: ((CalendarDate) -> Bool)?
    private let step: Int
    private let use24Hour: Bool
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let disabled: Bool
    private let clearable: Bool
    private let size: DateTimePickerSize?
    private let onValueChange: ((String) -> Void)?
    private let onClear: (() -> Void)?

    @State private var uncontrolled: String
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.locale) private var locale

    public init(
        label: String,
        value: String? = nil,
        defaultValue: String = "",
        min: String? = nil,
        max: String? = nil,
        isDateUnavailable: ((CalendarDate) -> Bool)? = nil,
        step: Int = 30,
        use24Hour: Bool = false,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false,
        clearable: Bool = false,
        size: DateTimePickerSize? = nil,
        onValueChange: ((String) -> Void)? = nil,
        onClear: (() -> Void)? = nil
    ) {
        self.label = label
        self.value = value
        self.defaultValue = defaultValue
        self.min = min
        self.max = max
        self.isDateUnavailable = isDateUnavailable
        self.step = step
        self.use24Hour = use24Hour
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.disabled = disabled
        self.clearable = clearable
        self.size = size
        self.onValueChange = onValueChange
        self.onClear = onClear
        self._uncontrolled = State(initialValue: defaultValue)
    }

    private var current: String {
        value ?? uncontrolled
    }

    private func update(_ next: String) {
        if value == nil {
            uncontrolled = next
        }
        onValueChange?(next)
    }

    private func clear() {
        // Also while the app keeps the value: one that clears it to `nil` leaves it to the picker,
        // which may still hold what was chosen before the app gave any.
        uncontrolled = ""
        onClear?()
    }

    /// The locale of the times.
    private var clock: Locale {
        guard use24Hour else { return locale }
        var components = Locale.Components(locale: locale)
        components.hourCycle = .zeroToTwentyThree
        return Locale(components: components)
    }

    public var body: some View {
        let chosen = DateTimeValue.parts(current)
        let times = DateTimeValue.times(on: chosen.day, min: min, max: max)

        let dateBinding = Binding<CalendarDate?>(
            get: { chosen.day },
            set: { next in
                guard let next else { return }
                update(DateTimeValue.choosing(day: next, in: current, min: min, max: max))
            }
        )
        let timeBinding = Binding<TimeOfDay?>(
            get: { chosen.time },
            set: { next in
                let first = DateTimeValue.firstDay(
                    min: min, max: max, isDateUnavailable: isDateUnavailable)
                guard let next, let day = chosen.day ?? first else { return }
                update(
                    DateTimeValue.choosing(time: next, in: current, today: day, min: min, max: max))
            }
        )

        VStack(alignment: .leading, spacing: theme.space.s1) {
            AcmeText(label, variant: .label, tone: .primary)
            HStack(spacing: theme.space.s2) {
                AcmeDatePicker(
                    label: labels.dateField.replacingOccurrences(of: "{name}", with: label),
                    value: dateBinding,
                    min: DateTimeValue.parts(min).day,
                    max: DateTimeValue.parts(max).day,
                    isDateUnavailable: isDateUnavailable,
                    placeholder: placeholder,
                    disabled: disabled,
                    clearable: clearable,
                    onClear: clear
                )
                .environment(\.acmeClearOverIcon, true)
                AcmeTimePicker(
                    label: labels.timeField.replacingOccurrences(of: "{name}", with: label),
                    value: timeBinding,
                    min: times.first,
                    max: times.last,
                    step: step,
                    disabled: disabled
                )
                .environment(\.locale, clock)
            }
            if let description, error == nil {
                AcmeText(description, variant: .detail, tone: .secondary)
            }
            if let error {
                AcmeText(error, variant: .detail, tone: .danger)
            }
        }
    }
}
