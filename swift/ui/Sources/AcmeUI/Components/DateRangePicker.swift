import SwiftUI

/// Date-range picker. On touch clients, opens a bottom sheet with scrolling months, start/end
/// summary pills at top, and a Done button at bottom; closing drops an incomplete single start.
public struct AcmeDateRangePicker: View {
    private let label: String?
    @Binding private var value: CalendarDateRange?
    private let minDate: CalendarDate?
    private let maxDate: CalendarDate?
    private let minLength: Int?
    private let maxLength: Int?
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let startLabel: String?
    private let endLabel: String?
    private let previousLabel: String?
    private let nextLabel: String?
    private let doneLabel: String?
    private let disabled: Bool
    private let referenceToday: CalendarDate

    @State private var isOpen = false
    @State private var draftStart: CalendarDate?
    @State private var draftEnd: CalendarDate?
    @Environment(\.acmeTheme) private var theme
    @Environment(\.locale) private var locale
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String? = nil,
        value: Binding<CalendarDateRange?>,
        min: CalendarDate? = nil,
        max: CalendarDate? = nil,
        minLength: Int? = nil,
        maxLength: Int? = nil,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        startLabel: String? = nil,
        endLabel: String? = nil,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        doneLabel: String? = nil,
        disabled: Bool = false,
        today: CalendarDate = .today
    ) {
        self.label = label
        self._value = value
        self.minDate = min
        self.maxDate = max
        self.minLength = minLength
        self.maxLength = maxLength
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.startLabel = startLabel
        self.endLabel = endLabel
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.doneLabel = doneLabel
        self.disabled = disabled
        self.referenceToday = today
    }

    private func handleTap(_ day: CalendarDate) {
        if let start = draftStart, draftEnd == nil {
            let candidate = CalendarDateRange(start: start, end: day)
            if let minLength, candidate.dayCount < minLength {
                draftStart = day
                draftEnd = nil
                return
            }
            if let maxLength, candidate.dayCount > maxLength {
                draftStart = day
                draftEnd = nil
                return
            }
            draftStart = candidate.start
            draftEnd = candidate.end
            value = candidate
        } else {
            draftStart = day
            draftEnd = nil
        }
    }

    private var months: [CalendarDate] {
        let anchor = value?.start ?? referenceToday
        let first = minDate.map { CalendarDate(year: $0.year, month: $0.month, day: 1) }
            ?? CalendarDate(year: anchor.year, month: anchor.month, day: 1)
        let last = maxDate.map { CalendarDate(year: $0.year, month: $0.month, day: 1) }
            ?? first.addingMonths(5)
        var result: [CalendarDate] = []
        var cursor = first
        var guardCount = 0
        while cursor <= last && guardCount < 24 {
            result.append(cursor)
            cursor = cursor.addingMonths(1)
            guardCount += 1
        }
        return result.isEmpty ? [first] : result
    }

    public var body: some View {
        let placeholder = self.placeholder ?? labels.choose
        PickerTriggerField(
            label: label,
            displayText: value?.formatted(locale: locale),
            placeholder: placeholder,
            description: description,
            error: error,
            disabled: disabled,
            trailingIcon: .calendar
        ) {
            draftStart = value?.start
            draftEnd = value?.end
            isOpen = true
        }
        .background(
            AcmeBottomSheet(
                open: $isOpen,
                title: label ?? placeholder,
                onClose: {
                    if draftEnd == nil {
                        draftStart = value?.start
                        draftEnd = value?.end
                    }
                }
            ) {
                AcmeDateRangeCalendarContent(
                    months: months,
                    start: draftStart,
                    end: draftEnd,
                    today: referenceToday,
                    min: minDate,
                    max: maxDate,
                    startLabel: startLabel ?? labels.start,
                    endLabel: endLabel ?? labels.end,
                    doneLabel: doneLabel ?? labels.done,
                    onSelectDay: handleTap,
                    onDone: { isOpen = false }
                )
            }
        )
    }
}

/// Reusable date-range sheet body with start/end summary pills, scrolling months, and Done action.
public struct AcmeDateRangeCalendarContent: View {
    private let months: [CalendarDate]
    private let start: CalendarDate?
    private let end: CalendarDate?
    private let today: CalendarDate
    private let minDate: CalendarDate?
    private let maxDate: CalendarDate?
    private let startLabel: String?
    private let endLabel: String?
    private let doneLabel: String?
    private let onSelectDay: (CalendarDate) -> Void
    private let onDone: () -> Void

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.locale) private var locale

    public init(
        months: [CalendarDate],
        start: CalendarDate?,
        end: CalendarDate?,
        today: CalendarDate = .today,
        min: CalendarDate? = nil,
        max: CalendarDate? = nil,
        startLabel: String? = nil,
        endLabel: String? = nil,
        doneLabel: String? = nil,
        onSelectDay: @escaping (CalendarDate) -> Void,
        onDone: @escaping () -> Void
    ) {
        self.months = months
        self.start = start
        self.end = end
        self.today = today
        self.minDate = min
        self.maxDate = max
        self.startLabel = startLabel
        self.endLabel = endLabel
        self.doneLabel = doneLabel
        self.onSelectDay = onSelectDay
        self.onDone = onDone
    }

    public var body: some View {
        let c = theme.colors
        let columns = Array(repeating: GridItem(.flexible(), spacing: 0), count: 7)

        VStack(spacing: theme.space.s3) {
            HStack(spacing: theme.space.s2) {
                endpointSummary(title: startLabel ?? labels.start, value: start?.formattedMedium(locale: locale) ?? "—", active: start == nil)
                endpointSummary(title: endLabel ?? labels.end, value: end?.formattedMedium(locale: locale) ?? "—", active: start != nil && end == nil)
            }
            .padding(.horizontal, theme.space.s4)

            LazyVGrid(columns: columns, spacing: 0) {
                ForEach(Array(CalendarDate.weekdaySymbols(locale: locale).enumerated()), id: \.offset) { _, symbol in
                    AcmeText.styled(
                        symbol,
                        variant: .footnote,
                        tone: .inherit,
                        color: c.datePickerWeekday,
                        alignment: .center
                    )
                    .frame(maxWidth: .infinity)
                }
            }
            .padding(.horizontal, theme.space.s4)

            ScrollView(.vertical) {
                LazyVStack(spacing: theme.space.s5) {
                    ForEach(months) { month in
                        AcmeCalendarMonthGrid(
                            year: month.year,
                            month: month.month,
                            today: today,
                            rangeStart: start,
                            rangeEnd: end,
                            min: minDate,
                            max: maxDate,
                            showMonthTitle: true,
                            onSelect: onSelectDay
                        )
                    }
                }
                .padding(.horizontal, theme.space.s4)
            }
            .frame(maxHeight: 360)

            AcmeButton(doneLabel ?? labels.done, variant: .primary, size: .md, fullWidth: true, action: onDone)
                .padding(.horizontal, theme.space.s4)
        }
    }

    private func endpointSummary(title: String, value: String, active: Bool) -> some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        return VStack(alignment: .leading, spacing: theme.space.s0_5) {
            AcmeText(title, variant: .footnote, tone: .secondary)
            AcmeText(value, variant: .label, tone: .primary, lineLimit: 1)
        }
        .padding(.horizontal, theme.space.s3)
        .padding(.vertical, theme.space.s2)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(shape.fill(c.backgroundSurface))
        .overlay(
            shape.strokeBorder(
                active ? c.borderFocus : c.borderDefault,
                lineWidth: active ? theme.border.widthThick : theme.border.widthThin
            )
        )
    }
}
