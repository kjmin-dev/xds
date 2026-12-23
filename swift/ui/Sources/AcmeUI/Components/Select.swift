import SwiftUI

public struct SelectOption<Value: Hashable & Sendable>: Sendable, Identifiable {
    public let value: Value
    public let label: String
    public let description: String?
    public let disabled: Bool

    public var id: Value { value }

    public init(
        value: Value,
        label: String,
        description: String? = nil,
        disabled: Bool = false
    ) {
        self.value = value
        self.label = label
        self.description = description
        self.disabled = disabled
    }
}

/// Selection control opening its options as full list rows in a bottom sheet. Supports single or multiple selection.
public struct AcmeSelect<Value: Hashable & Sendable>: View {
    private let label: String?
    private let options: [SelectOption<Value>]
    private let multiple: Bool
    private let singleValue: Binding<Value?>?
    private let multipleValues: Binding<Set<Value>>?
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let disabled: Bool

    @State private var isOpen = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String? = nil,
        options: [SelectOption<Value>],
        value: Binding<Value?>,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false
    ) {
        self.label = label
        self.options = options
        self.multiple = false
        self.singleValue = value
        self.multipleValues = nil
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.disabled = disabled
    }

    public init(
        label: String? = nil,
        options: [SelectOption<Value>],
        values: Binding<Set<Value>>,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false
    ) {
        self.label = label
        self.options = options
        self.multiple = true
        self.singleValue = nil
        self.multipleValues = values
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.disabled = disabled
    }

    private var displayText: String? {
        if multiple, let values = multipleValues?.wrappedValue {
            let chosen = options.filter { values.contains($0.value) }.map(\.label)
            return chosen.isEmpty ? nil : chosen.joined(separator: ", ")
        }
        if let value = singleValue?.wrappedValue {
            return options.first(where: { $0.value == value })?.label
        }
        return nil
    }

    private func isSelected(_ value: Value) -> Bool {
        if multiple {
            return multipleValues?.wrappedValue.contains(value) ?? false
        }
        return singleValue?.wrappedValue == value
    }

    private func select(_ value: Value) {
        if multiple, let binding = multipleValues {
            if binding.wrappedValue.contains(value) {
                binding.wrappedValue.remove(value)
            } else {
                binding.wrappedValue.insert(value)
            }
        } else if let binding = singleValue {
            binding.wrappedValue = value
            isOpen = false
        }
    }

    public var body: some View {
        let placeholder = self.placeholder ?? labels.choose
        PickerTriggerField(
            label: label,
            displayText: displayText,
            placeholder: placeholder,
            description: description,
            error: error,
            disabled: disabled,
            trailingIcon: .chevronDown
        ) {
            isOpen = true
        }
        .background(
            AcmeBottomSheet(open: $isOpen, title: label ?? placeholder) {
                VStack(spacing: 0) {
                    PickerOptionList(
                        options: options,
                        maxHeight: 360,
                        isSelected: isSelected,
                        onSelect: select
                    )

                    if multiple {
                        AcmeButton(labels.done, variant: .primary, size: .md, fullWidth: true) {
                            isOpen = false
                        }
                        .padding(.horizontal, theme.space.s4)
                        .padding(.top, theme.space.s3)
                    }
                }
            }
        )
    }
}
