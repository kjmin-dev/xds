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
    private let showMonthTitle: Bool
    private let onSelect: (CalendarDate) -> Void
    /// Whether a day between the bounds cannot be chosen either, as the end of a range that would
    /// be too long.
    var refuses: (CalendarDate) -> Bool = { _ in false }

    @Environment(\.acmeTheme) private var theme
    @Environment(\.locale) private var locale

    public init(
        year: Int,
        month: Int,
        today: CalendarDate = .today,
        selected: CalendarDate? = nil,
        rangeStart: CalendarDate? = nil,
        rangeEnd: CalendarDate? = nil,
        min: CalendarDate? = nil,
        max: CalendarDate? = nil,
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
        self.showMonthTitle = showMonthTitle
        self.onSelect = onSelect
    }

    private struct CalendarCell: Identifiable {
        let id: String
        let date: CalendarDate?
    }

    private func isDisabled(_ date: CalendarDate) -> Bool {
        if let minDate, date < minDate { return true }
        if let maxDate, date > maxDate { return true }
        return refuses(date)
    }

    public var body: some View {
        let c = theme.colors
        let offset = CalendarDate.firstWeekdayOffset(year: year, month: month)
        let days = CalendarDate.daysInMonth(year: year, month: month)
        let totalCells = ((offset + days + 6) / 7) * 7
        let cells: [CalendarCell] = (0..<totalCells).map { index in
            let dayNumber = index - offset + 1
            if dayNumber < 1 || dayNumber > days {
                return CalendarCell(id: "empty-\(year)-\(month)-\(index)", date: nil)
            }
            let date = CalendarDate(year: year, month: month, day: dayNumber)
            return CalendarCell(id: "\(year)-\(month)-\(dayNumber)", date: date)
        }
        let columns = Array(repeating: GridItem(.flexible(), spacing: 0), count: 7)
        let daySide = theme.sizes.calendarDay

        VStack(alignment: .leading, spacing: theme.space.s2) {
            if showMonthTitle {
                AcmeText.styled(
                    CalendarDate.monthTitle(year: year, month: month, locale: locale),
                    variant: .bodyStrong,
                    tone: .inherit,
                    color: c.datePickerHeading
                )
                .padding(.horizontal, theme.space.s1)
            }

            LazyVGrid(columns: columns, spacing: theme.space.s1) {
                ForEach(cells) { cell in
                    if let date = cell.date {
                        let dayNumber = date.day
                        let disabled = isDisabled(date)
                        let isEndpoint =
                            date == selected || date == rangeStart || date == rangeEnd
                        let inRange: Bool = {
                            guard let start = rangeStart, let end = rangeEnd else { return false }
                            return date > start && date < end
                        }()
                        let isToday = date == today

                        SwiftUI.Button {
                            onSelect(date)
                        } label: {
                            ZStack {
                                if inRange {
                                    Rectangle().fill(c.datePickerRangeBackground)
                                }
                                if isEndpoint {
                                    Circle()
                                        .fill(c.datePickerSelectedBackground)
                                        .padding(theme.space.s0_5)
                                } else if isToday {
                                    Circle()
                                        .strokeBorder(
                                            c.datePickerTodayBorder,
                                            lineWidth: theme.border.widthThin
                                        )
                                        .padding(theme.space.s0_5)
                                }

                                AcmeText.styled(
                                    "\(dayNumber)",
                                    variant: .label,
                                    tone: .inherit,
                                    color: disabled
                                        ? c.datePickerDisabledText
                                        : isEndpoint
                                            ? c.datePickerSelectedText
                                            : inRange
                                                ? c.datePickerRangeText
                                                : isToday
                                                    ? c.datePickerTodayText
                                                    : c.datePickerDayText
                                )
                            }
                            .frame(maxWidth: .infinity, minHeight: daySide)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .disabled(disabled)
                        .accessibilityLabel(date.formattedMedium(locale: locale))
                        .accessibilityAddTraits(isEndpoint ? [.isButton, .isSelected] : .isButton)
                    } else {
                        Color.clear.frame(height: daySide)
                    }
                }
            }
        }
    }
}

/// Single-date picker opening a calendar month sheet with localized month navigation controls.
public struct AcmeDatePicker: View {
    private let label: String?
    @Binding private var value: CalendarDate?
    private let minDate: CalendarDate?
    private let maxDate: CalendarDate?
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let previousLabel: String?
    private let nextLabel: String?
    private let disabled: Bool
    private let referenceToday: CalendarDate

    @State private var isOpen = false
    @State private var displayedMonth: CalendarDate
    @Environment(\.acmeTheme) private var theme
    @Environment(\.locale) private var locale
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String? = nil,
        value: Binding<CalendarDate?>,
        min: CalendarDate? = nil,
        max: CalendarDate? = nil,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        disabled: Bool = false,
        today: CalendarDate = .today
    ) {
        self.label = label
        self._value = value
        self.minDate = min
        self.maxDate = max
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.disabled = disabled
        self.referenceToday = today
        let initial = value.wrappedValue ?? today
        self._displayedMonth = State(
            initialValue: CalendarDate(year: initial.year, month: initial.month, day: 1)
        )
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
            trailingIcon: .calendar
        ) {
            let anchor = value ?? referenceToday
            displayedMonth = CalendarDate(year: anchor.year, month: anchor.month, day: 1)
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

/// Reusable single-month calendar body with header navigation and weekday row.
public struct AcmeDatePickerCalendarContent: View {
    @Binding private var displayedMonth: CalendarDate
    private let selected: CalendarDate?
    private let today: CalendarDate
    private let minDate: CalendarDate?
    private let maxDate: CalendarDate?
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
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        onSelect: @escaping (CalendarDate) -> Void
    ) {
        self._displayedMonth = displayedMonth
        self.selected = selected
        self.today = today
        self.minDate = min
        self.maxDate = max
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.onSelect = onSelect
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
                    size: .sm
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
                    size: .sm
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
                onSelect: onSelect
            )
        }
        .padding(.horizontal, theme.space.s4)
    }
}
