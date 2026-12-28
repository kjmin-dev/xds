import SwiftUI

/// Shared picker field button chrome used by Select, Combobox, DatePicker, DateRangePicker, and TimePicker.
struct PickerTriggerField: View {
    let label: String?
    let displayText: String?
    let placeholder: String
    let description: String?
    let error: String?
    let disabled: Bool
    let trailingIcon: IconName
    let action: () -> Void

    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled

    var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let invalid = error != nil
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        VStack(alignment: .leading, spacing: theme.space.s1_5) {
            if let label {
                AcmeText.styled(
                    label,
                    variant: .label,
                    tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
            }

            SwiftUI.Button(action: action) {
                HStack(spacing: theme.space.s2) {
                    AcmeText.styled(
                        displayText ?? placeholder,
                        variant: .body,
                        tone: .inherit,
                        color: inactive
                            ? c.textDisabled
                            : (displayText != nil ? c.fieldText : c.fieldPlaceholder),
                        lineLimit: 1
                    )
                    .frame(maxWidth: .infinity, alignment: .leading)

                    AcmeIcon(
                        trailingIcon,
                        size: .sm,
                        color: inactive ? c.textDisabled : c.textTertiary
                    )
                }
                .padding(.horizontal, theme.space.s3)
                .frame(minHeight: theme.sizes.controlMd)
                .background(shape.fill(inactive ? c.backgroundDisabled : c.fieldBackground))
                .overlay(
                    shape.strokeBorder(
                        invalid ? c.fieldBorderInvalid : c.fieldBorder,
                        lineWidth: invalid ? theme.border.widthThick : theme.border.widthThin
                    )
                )
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .disabled(inactive)
            .accessibilityLabel(label ?? placeholder)
            .accessibilityValue(displayText ?? "")

            if let error {
                AcmeText(error, variant: .footnote, tone: .danger)
            } else if let description {
                AcmeText(description, variant: .footnote, tone: .secondary)
            }
        }
    }
}

/// The options in the sheet of a Select or a Combobox, a check mark beside the chosen ones. They
/// scroll once they are taller than `maxHeight`.
struct PickerOptionList<Value: Hashable & Sendable>: View {
    let options: [SelectOption<Value>]
    let maxHeight: CGFloat
    let isSelected: (Value) -> Bool
    let onSelect: (Value) -> Void

    @Environment(\.acmeTheme) private var theme

    var body: some View {
        ScrollView(.vertical) {
            FittedRows(count: options.count) {
                ForEach(options) { option in
                    let selected = isSelected(option.value)
                    AcmeListRow(
                        title: option.label,
                        description: option.description,
                        disabled: option.disabled,
                        selected: selected,
                        onPress: { onSelect(option.value) }
                    ) {
                        if selected {
                            AcmeIcon(.check, size: .sm, color: theme.colors.accentDefault)
                        }
                    }
                }
            }
        }
        .scrollBounceBehavior(.basedOnSize)
        .fittedHeight(max: maxHeight)
    }
}

/// The days of a month, as the calendars of DatePicker and DateRangePicker draw them.
struct PickerMonthGrid: View {
    let year: Int
    let month: Int
    let today: CalendarDate
    var selected: CalendarDate?
    var rangeStart: CalendarDate?
    var rangeEnd: CalendarDate?
    let minDate: CalendarDate?
    let maxDate: CalendarDate?
    let showMonthTitle: Bool
    /// Whether a day between the bounds cannot be chosen either, as the end of a range that would
    /// be too long.
    var refuses: (CalendarDate) -> Bool = { _ in false }
    let onSelect: (CalendarDate) -> Void

    @Environment(\.acmeTheme) private var theme
    @Environment(\.locale) private var locale

    private struct CalendarCell: Identifiable {
        let id: String
        let date: CalendarDate?
    }

    private func isDisabled(_ date: CalendarDate) -> Bool {
        if let minDate, date < minDate { return true }
        if let maxDate, date > maxDate { return true }
        return refuses(date)
    }

    var body: some View {
        let c = theme.colors
        // The columns before the first day, in weeks that start as the locale's do.
        let offset = (CalendarDate.firstWeekdayOffset(year: year, month: month)
            - CalendarDate.firstWeekday(locale: locale) + 7) % 7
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
