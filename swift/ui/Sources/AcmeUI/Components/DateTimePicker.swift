import SwiftUI

public enum DateTimePickerSize: String, Sendable, Equatable, Hashable, CaseIterable {
    case sm
    case md
}

private func parseCalendarDate(_ raw: String) -> CalendarDate? {
    let parts = raw.split(separator: "-")
    guard parts.count == 3,
          let year = Int(parts[0]),
          let month = Int(parts[1]),
          let day = Int(parts[2])
    else { return nil }
    return CalendarDate(year: year, month: month, day: day)
}

private func formatCalendarDate(_ date: CalendarDate) -> String {
    String(format: "%04d-%02d-%02d", date.year, date.month, date.day)
}

private func parseTimeOfDay(_ raw: String) -> TimeOfDay? {
    let parts = raw.prefix(5).split(separator: ":")
    guard parts.count == 2,
          let hour = Int(parts[0]),
          let minute = Int(parts[1])
    else { return nil }
    return TimeOfDay(hour: hour, minute: minute)
}

private func formatTimeOfDay(_ time: TimeOfDay) -> String {
    String(format: "%02d:%02d", time.hour, time.minute)
}

/// Composes `AcmeDatePicker` and `AcmeTimePicker` to select an ISO `YYYY-MM-DDTHH:MM` value.
public struct AcmeDateTimePicker: View {
    private let label: String
    private let value: String?
    private let defaultValue: String
    private let min: String?
    private let max: String?
    private let step: Int
    private let use24Hour: Bool
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let disabled: Bool
    private let size: DateTimePickerSize?
    private let onValueChange: ((String) -> Void)?

    @State private var uncontrolled: String
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        label: String,
        value: String? = nil,
        defaultValue: String = "",
        min: String? = nil,
        max: String? = nil,
        step: Int = 30,
        use24Hour: Bool = false,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false,
        size: DateTimePickerSize? = nil,
        onValueChange: ((String) -> Void)? = nil
    ) {
        self.label = label
        self.value = value
        self.defaultValue = defaultValue
        self.min = min
        self.max = max
        self.step = step
        self.use24Hour = use24Hour
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.disabled = disabled
        self.size = size
        self.onValueChange = onValueChange
        self._uncontrolled = State(initialValue: defaultValue)
    }

    private var current: String {
        value ?? uncontrolled
    }

    private func update(date: String, time: String) {
        let next = date.isEmpty ? "" : "\(date)T\(time.isEmpty ? "00:00" : time)"
        if value == nil {
            uncontrolled = next
        }
        onValueChange?(next)
    }

    public var body: some View {
        let resolvedSize = size ?? defaults.dateTimePicker.size ?? .md
        let parts = current.split(separator: "T", maxSplits: 1).map(String.init)
        let datePart = parts.first ?? ""
        let timePart = parts.count > 1 ? String(parts[1].prefix(5)) : ""
        let minParts = min?.split(separator: "T", maxSplits: 1).map(String.init)
        let maxParts = max?.split(separator: "T", maxSplits: 1).map(String.init)

        let dateBinding = Binding<CalendarDate?>(
            get: { parseCalendarDate(datePart) },
            set: { next in
                if let next {
                    update(date: formatCalendarDate(next), time: timePart.isEmpty ? "09:00" : timePart)
                }
            }
        )
        let timeBinding = Binding<TimeOfDay?>(
            get: { parseTimeOfDay(timePart) },
            set: { next in
                if let next {
                    update(date: datePart.isEmpty ? "2026-01-01" : datePart, time: formatTimeOfDay(next))
                }
            }
        )

        VStack(alignment: .leading, spacing: theme.space.s1) {
            AcmeText(label, variant: .label, tone: .primary)
            HStack(spacing: theme.space.s2) {
                AcmeDatePicker(
                    label: "\(label) date",
                    value: dateBinding,
                    min: minParts.flatMap { $0.first.flatMap(parseCalendarDate) },
                    max: maxParts.flatMap { $0.first.flatMap(parseCalendarDate) },
                    placeholder: placeholder ?? (resolvedSize == .sm ? "Date" : "Select date"),
                    disabled: disabled
                )
                AcmeTimePicker(
                    label: "\(label) time",
                    value: timeBinding,
                    min: minParts.flatMap { $0.count > 1 ? parseTimeOfDay($0[1]) : nil } ?? TimeOfDay(hour: 0, minute: 0),
                    max: maxParts.flatMap { $0.count > 1 ? parseTimeOfDay($0[1]) : nil } ?? TimeOfDay(hour: 23, minute: 59),
                    step: step,
                    disabled: disabled
                )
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
