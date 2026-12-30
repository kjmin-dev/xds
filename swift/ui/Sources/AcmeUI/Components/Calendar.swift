import SwiftUI

/// Inline calendar grid for choosing a single day without opening a popup or sheet.
/// `isDateUnavailable` tells whether a day cannot be chosen, though it is between `min` and `max`:
/// one that is booked, or a day of the weekend.
public struct AcmeCalendar: View {
    private let label: String
    @Binding private var value: CalendarDate?
    private let minDate: CalendarDate?
    private let maxDate: CalendarDate?
    private let isDateUnavailable: ((CalendarDate) -> Bool)?
    private let disabled: Bool
    private let previousLabel: String?
    private let nextLabel: String?
    private let referenceToday: CalendarDate

    @State private var displayedMonth: CalendarDate
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String,
        value: Binding<CalendarDate?>,
        min: CalendarDate? = nil,
        max: CalendarDate? = nil,
        isDateUnavailable: ((CalendarDate) -> Bool)? = nil,
        disabled: Bool = false,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        today: CalendarDate = .today
    ) {
        self.label = label
        self._value = value
        self.minDate = min
        self.maxDate = max
        self.isDateUnavailable = isDateUnavailable
        self.disabled = disabled
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.referenceToday = today
        self._displayedMonth = State(
            initialValue: (value.wrappedValue ?? today).clamped(min: min, max: max)
        )
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)

        AcmeDatePickerCalendarContent(
            displayedMonth: $displayedMonth,
            selected: value,
            today: referenceToday,
            min: minDate,
            max: maxDate,
            isDateUnavailable: isDateUnavailable,
            previousLabel: previousLabel ?? labels.previousMonth,
            nextLabel: nextLabel ?? labels.nextMonth
        ) { chosen in
            guard !disabled else { return }
            value = chosen
        }
        .padding(.vertical, theme.space.s3)
        .background(shape.fill(c.backgroundSurface))
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .disabled(disabled)
        .opacity(disabled ? 0.5 : 1)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
}
