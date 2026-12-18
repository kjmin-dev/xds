import SwiftUI

/// Inline calendar grid for choosing a single day without opening a popup or sheet.
public struct AcmeCalendar: View {
    private let label: String
    @Binding private var value: CalendarDate?
    private let minDate: CalendarDate?
    private let maxDate: CalendarDate?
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
        disabled: Bool = false,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        today: CalendarDate = .today
    ) {
        self.label = label
        self._value = value
        self.minDate = min
        self.maxDate = max
        self.disabled = disabled
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.referenceToday = today
        let initial = value.wrappedValue ?? today
        self._displayedMonth = State(
            initialValue: CalendarDate(year: initial.year, month: initial.month, day: 1)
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
