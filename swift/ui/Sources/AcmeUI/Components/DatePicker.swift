import SwiftUI

/// Calendar month grid view shared by `AcmeDatePicker` and `AcmeDateRangePicker`.
public struct AcmeCalendarMonthGrid: View {
    private let year: Int
    private let month: Int
    private let today: CalendarDate
    private let selected: CalendarDate?
    private let rangeStart: CalendarDate?
    private let rangeEnd: CalendarDate?
    private let minDate: CalendarDate?
    private let maxDate: CalendarDate?
    private let isDateUnavailable: ((CalendarDate) -> Bool)?
    private let showMonthTitle: Bool
    private let onSelect: (CalendarDate) -> Void

    public init(
        year: Int,
        month: Int,
        today: CalendarDate = .today,
        selected: CalendarDate? = nil,
        rangeStart: CalendarDate? = nil,
        rangeEnd: CalendarDate? = nil,
        min: CalendarDate? = nil,
        max: CalendarDate? = nil,
        isDateUnavailable: ((CalendarDate) -> Bool)? = nil,
        showMonthTitle: Bool = false,
        onSelect: @escaping (CalendarDate) -> Void
    ) {
        self.year = year
        self.month = month
        self.today = today
        self.selected = selected
        self.rangeStart = rangeStart
        self.rangeEnd = rangeEnd
        self.minDate = min
        self.maxDate = max
        self.isDateUnavailable = isDateUnavailable
        self.showMonthTitle = showMonthTitle
        self.onSelect = onSelect
    }

    public var body: some View {
        PickerMonthGrid(
            year: year,
            month: month,
            today: today,
            selected: selected,
            rangeStart: rangeStart,
            rangeEnd: rangeEnd,
            minDate: minDate,
            maxDate: maxDate,
            showMonthTitle: showMonthTitle,
            refuses: { isDateUnavailable?($0) ?? false },
            onSelect: onSelect
        )
    }
}

/// Single-date picker opening a calendar month sheet with localized month navigation controls.
/// `isDateUnavailable` tells whether a day cannot be chosen, though it is between `min` and `max`:
/// one that is booked, or a day of the weekend. It is shown as the days outside them are.
public struct AcmeDatePicker: View {
    private let label: String?
    @Binding private var value: CalendarDate?
    private let minDate: CalendarDate?
    private let maxDate: CalendarDate?
    private let isDateUnavailable: ((CalendarDate) -> Bool)?
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let previousLabel: String?
    private let nextLabel: String?
    private let disabled: Bool
    private let clearable: Bool
    private let onClear: (() -> Void)?
    private let referenceToday: CalendarDate

    @State private var isOpen = false
    /// Any day of the month shown: it opens on the chosen day's, or on today's while none is chosen,
    /// held between `min` and `max`.
    @State private var displayedMonth: CalendarDate
    @Environment(\.acmeTheme) private var theme
    @Environment(\.locale) private var locale
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String? = nil,
        value: Binding<CalendarDate?>,
        min: CalendarDate? = nil,
        max: CalendarDate? = nil,
        isDateUnavailable: ((CalendarDate) -> Bool)? = nil,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        disabled: Bool = false,
        clearable: Bool = false,
        today: CalendarDate = .today,
        onClear: (() -> Void)? = nil
    ) {
        self.label = label
        self._value = value
        self.minDate = min
        self.maxDate = max
        self.isDateUnavailable = isDateUnavailable
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.disabled = disabled
        self.clearable = clearable
        self.onClear = onClear
        self.referenceToday = today
        self._displayedMonth = State(
            initialValue: (value.wrappedValue ?? today).clamped(min: min, max: max)
        )
    }

    /// What the control in the field does, while there is a choice to take away.
    private var clear: (() -> Void)? {
        guard clearable, value != nil else { return nil }
        return {
            value = nil
            onClear?()
        }
    }

    public var body: some View {
        let placeholder = self.placeholder ?? labels.choose
        PickerTriggerField(
            label: label,
            displayText: value?.formattedMedium(locale: locale),
            placeholder: placeholder,
            description: description,
            error: error,
            disabled: disabled,
            trailingIcon: .calendar,
            clear: clear
        ) {
            displayedMonth = (value ?? referenceToday).clamped(min: minDate, max: maxDate)
            isOpen = true
        }
        .background(
            AcmeBottomSheet(open: $isOpen, title: label ?? placeholder) {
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
                    value = chosen
                    isOpen = false
                }
            }
        )
    }
}

/// Reusable single-month calendar body with header navigation and weekday row. A month button is
/// disabled where every day before or after the month shown is outside `min` and `max`.
public struct AcmeDatePickerCalendarContent: View {
    @Binding private var displayedMonth: CalendarDate
    private let selected: CalendarDate?
    private let today: CalendarDate
    private let minDate: CalendarDate?
    private let maxDate: CalendarDate?
    private let isDateUnavailable: ((CalendarDate) -> Bool)?
    private let previousLabel: String?
    private let nextLabel: String?
    private let onSelect: (CalendarDate) -> Void

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.locale) private var locale

    public init(
        displayedMonth: Binding<CalendarDate>,
        selected: CalendarDate?,
        today: CalendarDate = .today,
        min: CalendarDate? = nil,
        max: CalendarDate? = nil,
        isDateUnavailable: ((CalendarDate) -> Bool)? = nil,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        onSelect: @escaping (CalendarDate) -> Void
    ) {
        self._displayedMonth = displayedMonth
        self.selected = selected
        self.today = today
        self.minDate = min
        self.maxDate = max
        self.isDateUnavailable = isDateUnavailable
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.onSelect = onSelect
    }

    /// Whether a day can be chosen before (`months` -1) or after (+1) the month shown.
    private func reaches(_ months: Int) -> Bool {
        let (year, month) = (displayedMonth.year, displayedMonth.month)
        if months < 0 {
            return minDate.map { $0 < CalendarDate(year: year, month: month, day: 1) } ?? true
        }
        let last = CalendarDate(
            year: year, month: month, day: CalendarDate.daysInMonth(year: year, month: month))
        return maxDate.map { last < $0 } ?? true
    }

    public var body: some View {
        let c = theme.colors
        let columns = Array(repeating: GridItem(.flexible(), spacing: 0), count: 7)

        VStack(spacing: theme.space.s3) {
            HStack {
                AcmeIconButton(
                    icon: .chevronLeft,
                    label: previousLabel ?? labels.previousMonth,
                    variant: .ghost,
                    size: .sm,
                    disabled: !reaches(-1)
                ) {
                    displayedMonth = displayedMonth.addingMonths(-1)
                }

                Spacer()

                AcmeText.styled(
                    CalendarDate.monthTitle(
                        year: displayedMonth.year,
                        month: displayedMonth.month,
                        locale: locale
                    ),
                    variant: .bodyStrong,
                    tone: .inherit,
                    color: c.datePickerHeading
                )

                Spacer()

                AcmeIconButton(
                    icon: .chevronRight,
                    label: nextLabel ?? labels.nextMonth,
                    variant: .ghost,
                    size: .sm,
                    disabled: !reaches(1)
                ) {
                    displayedMonth = displayedMonth.addingMonths(1)
                }
            }

            let weekdayColumns = CalendarDate.weekdaySymbols(locale: locale).enumerated().map { index, symbol in
                (id: "\(index)-\(symbol)", symbol: symbol)
            }
            LazyVGrid(columns: columns, spacing: 0) {
                ForEach(weekdayColumns, id: \.id) { column in
                    AcmeText.styled(
                        column.symbol,
                        variant: .footnote,
                        tone: .inherit,
                        color: c.datePickerWeekday,
                        alignment: .center
                    )
                    .frame(maxWidth: .infinity)
                }
            }

            AcmeCalendarMonthGrid(
                year: displayedMonth.year,
                month: displayedMonth.month,
                today: today,
                selected: selected,
                min: minDate,
                max: maxDate,
                isDateUnavailable: isDateUnavailable,
                onSelect: onSelect
            )
        }
        .padding(.horizontal, theme.space.s4)
    }
}
