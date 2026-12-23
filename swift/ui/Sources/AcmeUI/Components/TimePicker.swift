import SwiftUI

/// Time-of-day picker opening selectable step intervals as full list rows in a bottom sheet. The
/// times are on the clock of the locale in effect.
public struct AcmeTimePicker: View {
    private let label: String?
    @Binding private var value: TimeOfDay?
    private let minTime: TimeOfDay
    private let maxTime: TimeOfDay
    private let step: Int
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let disabled: Bool

    @State private var isOpen = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.locale) private var locale

    public init(
        label: String? = nil,
        value: Binding<TimeOfDay?>,
        min: TimeOfDay = TimeOfDay(hour: 0, minute: 0),
        max: TimeOfDay = TimeOfDay(hour: 23, minute: 59),
        step: Int = 30,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false
    ) {
        self.label = label
        self._value = value
        self.minTime = min
        self.maxTime = max
        self.step = Swift.max(1, step)
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.disabled = disabled
    }

    private var times: [TimeOfDay] {
        TimeOfDay.steps(min: minTime, max: maxTime, step: step)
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
            trailingIcon: .clock
        ) {
            isOpen = true
        }
        .background(
            AcmeBottomSheet(open: $isOpen, title: label ?? placeholder) {
                ScrollViewReader { proxy in
                    ScrollView(.vertical) {
                        FittedRows(count: times.count) {
                            ForEach(times) { time in
                                let selected = time == value
                                AcmeListRow(
                                    title: time.formatted(locale: locale),
                                    selected: selected,
                                    onPress: {
                                        value = time
                                        isOpen = false
                                    }
                                ) {
                                    if selected {
                                        AcmeIcon(
                                            .check,
                                            size: .sm,
                                            color: theme.colors.accentDefault
                                        )
                                    }
                                }
                                .id(time.id)
                            }
                        }
                    }
                    .scrollBounceBehavior(.basedOnSize)
                    .fittedHeight(max: 340)
                    .onAppear {
                        if let current = value {
                            proxy.scrollTo(current.id, anchor: .center)
                        }
                    }
                }
            }
        )
    }
}
