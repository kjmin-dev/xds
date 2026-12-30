import SwiftUI

/// Date-range picker. On touch clients, opens a bottom sheet with scrolling months, start/end
/// summary pills at top, and a Done button at bottom; closing drops an incomplete single start.
/// The months go from `min` to `max`, or from a year before the one it opens on to two years after
/// it. `minLength` and `maxLength` count the days the end is after the start: 1 for a stay of a
/// night at least. No range holds a day for which `isDateUnavailable` is true: with a start chosen,
/// the days after the next such day cannot be its end.
public struct AcmeDateRangePicker: View {
    private let label: String?
    @Binding private var value: CalendarDateRange?
    private let minDate: CalendarDate?
    private let maxDate: CalendarDate?
    private let isDateUnavailable: ((CalendarDate) -> Bool)?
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
    private let clearable: Bool
    private let onClear: (() -> Void)?
    private let referenceToday: CalendarDate

    @State private var isOpen = false
    @State private var draft = DateRangeDraft()
    /// The day the sheet opened on. The months are listed around it and not around the value, or
    /// they would move under the finger as a range is chosen.
    @State private var opening: CalendarDate?
    @Environment(\.acmeTheme) private var theme
    @Environment(\.locale) private var locale
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String? = nil,
        value: Binding<CalendarDateRange?>,
        min: CalendarDate? = nil,
        max: CalendarDate? = nil,
        isDateUnavailable: ((CalendarDate) -> Bool)? = nil,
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
        clearable: Bool = false,
        today: CalendarDate = .today,
        onClear: (() -> Void)? = nil
    ) {
        self.label = label
        self._value = value
        self.minDate = min
        self.maxDate = max
        self.isDateUnavailable = isDateUnavailable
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
        self.clearable = clearable
        self.onClear = onClear
        self.referenceToday = today
    }

    private func handleTap(_ day: CalendarDate) {
        let unavailable = isDateUnavailable.map { UnavailableDays(after: draft, isUnavailable: $0) }
        if let range = draft.press(
            day, minLength: minLength, maxLength: maxLength, unavailable: unavailable)
        {
            value = range
        }
    }

    /// The day whose month the sheet opens on: the start, or today while none is chosen.
    private var openingDay: CalendarDate {
        (value?.start ?? referenceToday).clamped(min: minDate, max: maxDate)
    }

    private var calendar: some View {
        let opening = self.opening ?? openingDay
        var content = AcmeDateRangeCalendarContent(
            months: DateRangeDraft.months(min: minDate, max: maxDate, opening: opening),
            start: draft.start,
            end: draft.end,
            today: referenceToday,
            min: minDate,
            max: maxDate,
            startLabel: startLabel ?? labels.start,
            endLabel: endLabel ?? labels.end,
            doneLabel: doneLabel ?? labels.done,
            onSelectDay: handleTap,
            onDone: { isOpen = false }
        )
        content.opening = opening
        let unavailable = isDateUnavailable.map { UnavailableDays(after: draft, isUnavailable: $0) }
        content.refuses = {
            draft.refuses($0, minLength: minLength, maxLength: maxLength, unavailable: unavailable)
        }
        return content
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
            displayText: value?.formatted(locale: locale),
            placeholder: placeholder,
            description: description,
            error: error,
            disabled: disabled,
            trailingIcon: .calendar,
            clear: clear
        ) {
            draft = DateRangeDraft(value)
            opening = openingDay
            isOpen = true
        }
        .background(
            AcmeBottomSheet(
                open: $isOpen,
                title: label ?? placeholder,
                onClose: {
                    if draft.isOpen { draft = DateRangeDraft(value) }
                }
            ) {
                calendar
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
    /// The day whose month is at the top as the list appears. The first month without one.
    var opening: CalendarDate?
    /// Whether a day between the bounds cannot be chosen now.
    var refuses: (CalendarDate) -> Bool = { _ in false }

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

            MonthList(months: months, opening: opening, month: grid)
                .frame(maxHeight: 360)

            AcmeButton(doneLabel ?? labels.done, variant: .primary, size: .md, fullWidth: true, action: onDone)
                .padding(.horizontal, theme.space.s4)
        }
    }

    private func grid(of month: CalendarDate) -> some View {
        PickerMonthGrid(
            year: month.year,
            month: month.month,
            today: today,
            rangeStart: start,
            rangeEnd: end,
            minDate: minDate,
            maxDate: maxDate,
            showMonthTitle: true,
            refuses: refuses,
            onSelect: onSelectDay
        )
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

/// The months one under the other, each drawn as it comes into sight.
private struct MonthList<Month: View>: View {
    let months: [CalendarDate]
    let opening: CalendarDate?
    let month: (CalendarDate) -> Month

    /// Where the opening month is in the list, once it is drawn, and where the months end. Held
    /// aside: as a state it would draw the months again with every step of a scroll.
    private final class Place {
        var top: CGFloat?
        var end: CGFloat = .infinity
        var height: CGFloat = 0

        /// The last months cannot come to the top, and stand at the end of the list.
        var isReached: Bool {
            guard let top else { return false }
            return abs(top) < 1 || (top > 0 && end < height + 1)
        }
    }

    @State private var place = Place()
    @State private var isPlaced = false
    @Environment(\.acmeTheme) private var theme

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView(.vertical) {
                LazyVStack(spacing: theme.space.s5) {
                    ForEach(months, id: \.monthNumber) { each in
                        month(each)
                            .onGeometryChange(for: CGFloat.self) {
                                $0.frame(in: .named(MonthSpace())).minY
                            } action: {
                                if each.monthNumber == opening?.monthNumber { place.top = $0 }
                            }
                    }
                }
                .onGeometryChange(for: CGFloat.self) {
                    $0.frame(in: .named(MonthSpace())).maxY
                } action: {
                    place.end = $0
                }
                .padding(.horizontal, theme.space.s4)
            }
            .coordinateSpace(.named(MonthSpace()))
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { place.height = $0 }
            // Not shown at the months it passes on its way.
            .opacity(isPlaced || opening == nil ? 1 : 0)
            .task {
                if let opening { await scroll(proxy, to: opening) }
                isPlaced = true
            }
        }
    }

    /// Scrolls to a month that may be years away. The list only guesses how tall the months are
    /// that it has not drawn, so it comes closer each time, and is there after two or three frames.
    private func scroll(_ proxy: ScrollViewProxy, to opening: CalendarDate) async {
        for _ in 0..<30 where !Task.isCancelled {
            proxy.scrollTo(opening.monthNumber, anchor: .top)
            try? await Task.sleep(for: .milliseconds(16))
            if place.isReached { return }
        }
    }
}

private struct MonthSpace: Hashable {}

/// The days that cannot be chosen while a range is, asked for one by one and once: every day of
/// every month drawn asks whether one lies before it.
final class UnavailableDays {
    private let isUnavailable: (CalendarDate) -> Bool
    /// The last day asked for after the start that waits for its end.
    private var asked: CalendarDate?
    private var barrier: CalendarDate?

    init(after draft: DateRangeDraft, isUnavailable: @escaping (CalendarDate) -> Bool) {
        self.isUnavailable = isUnavailable
        asked = draft.isOpen ? draft.start : nil
    }

    func contains(_ day: CalendarDate) -> Bool { isUnavailable(day) }

    /// Whether a range from the start to `day` would hold one of them after its start.
    func lieBefore(_ day: CalendarDate) -> Bool {
        while barrier == nil, let last = asked, last < day {
            let next = last.addingDay()
            asked = next
            if isUnavailable(next) { barrier = next }
        }
        return barrier.map { $0 <= day } ?? false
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
    /// the start to the end, which are the nights of a stay. No range holds a day of `unavailable`.
    func refuses(
        _ day: CalendarDate, minLength: Int?, maxLength: Int?, unavailable: UnavailableDays? = nil
    ) -> Bool {
        if let unavailable, unavailable.contains(day) { return true }
        guard let start, isOpen, day >= start else { return false }
        let length = start.days(until: day)
        return length < minLength ?? 0 || length > maxLength ?? .max
            || unavailable?.lieBefore(day) ?? false
    }

    /// Takes a press on `day`, and returns the range if the day ends it. Over a whole range the day
    /// starts another, and before the start it starts again from there.
    mutating func press(
        _ day: CalendarDate, minLength: Int?, maxLength: Int?, unavailable: UnavailableDays? = nil
    ) -> CalendarDateRange? {
        guard
            !refuses(day, minLength: minLength, maxLength: maxLength, unavailable: unavailable)
        else { return nil }
        guard let start, isOpen, day >= start else {
            self = DateRangeDraft(startingOn: day)
            return nil
        }
        end = day
        return CalendarDateRange(start: start, end: day)
    }

    /// The months the sheet lists: from the one of `min` to the one of `max`. Without `min` they
    /// start a year before `opening`, and without `max` they end two years after it.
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

private extension CalendarDate {
    /// Counts the months, so that they can be compared and told apart without their names.
    var monthNumber: Int { year * 12 + month }
}
