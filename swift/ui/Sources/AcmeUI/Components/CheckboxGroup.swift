import SwiftUI

public struct CheckboxOption<Value: Hashable & Sendable>: Sendable, Identifiable {
    public let value: Value
    public let label: String
    public let description: String?
    public let disabled: Bool
    public var id: Value { value }
    public init(value: Value, label: String, description: String? = nil, disabled: Bool = false) {
        self.value = value
        self.label = label
        self.description = description
        self.disabled = disabled
    }
}

public struct AcmeCheckboxGroup<Value: Hashable & Sendable>: View {
    private let label: String
    private let options: [CheckboxOption<Value>]
    @Binding private var values: [Value]
    private let description: String?
    private let error: String?
    private let disabled: Bool
    @Environment(\.acmeTheme) private var theme

    public init(
        label: String, options: [CheckboxOption<Value>], values: Binding<[Value]>,
        description: String? = nil, error: String? = nil, disabled: Bool = false
    ) {
        self.label = label
        self.options = options
        self._values = values
        self.description = description
        self.error = error
        self.disabled = disabled
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: theme.space.s2) {
            AcmeText.styled(
                label, variant: .label, tone: .inherit,
                color: disabled ? theme.colors.textDisabled : theme.colors.textPrimary)
            ForEach(options) { option in
                VStack(alignment: .leading, spacing: theme.space.s1) {
                    AcmeCheckbox(
                        option.label,
                        checked: Binding(
                            get: { values.contains(option.value) },
                            set: { checked in
                                var selected = Set(values)
                                if checked {
                                    selected.insert(option.value)
                                } else {
                                    selected.remove(option.value)
                                }
                                var seen = Set<Value>()
                                values = options.map(\.value).filter {
                                    selected.contains($0) && seen.insert($0).inserted
                                }
                            }
                        ), disabled: disabled || option.disabled
                    )
                    .accessibilityHint(
                        [option.description, error].compactMap { $0 }.joined(separator: ", "))
                    if let help = option.description {
                        AcmeText.styled(
                            help, variant: .detail, tone: .inherit,
                            color: (disabled || option.disabled)
                                ? theme.colors.textDisabled : theme.colors.textSecondary)
                    }
                }
            }
            if let help = error ?? description {
                AcmeText(help, variant: .detail, tone: error == nil ? .secondary : .danger)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
}
