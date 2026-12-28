import SwiftUI

public struct SelectOption<Value: Hashable & Sendable>: Sendable, Equatable, Identifiable {
    public let value: Value
    public let label: String
    public let description: String?
    /// Shown and not to be chosen.
    public let disabled: Bool
    /// The name of the group it is listed in. The options of a group are listed together under
    /// it, the groups in the order they are first given.
    public let group: String?

    public var id: Value { value }

    public init(
        value: Value,
        label: String,
        description: String? = nil,
        disabled: Bool = false,
        group: String? = nil
    ) {
        self.value = value
        self.label = label
        self.description = description
        self.disabled = disabled
        self.group = group
    }
}

/// Selection control opening its options as full list rows in a bottom sheet. Supports single or multiple selection.
/// With `clearable`, a control in the field takes the choice out of the binding, then calls
/// `onClear`.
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
    private let clearable: Bool
    private let onClear: (() -> Void)?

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
        disabled: Bool = false,
        clearable: Bool = false,
        onClear: (() -> Void)? = nil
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
        self.clearable = clearable
        self.onClear = onClear
    }

    public init(
        label: String? = nil,
        options: [SelectOption<Value>],
        values: Binding<Set<Value>>,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false,
        clearable: Bool = false,
        onClear: (() -> Void)? = nil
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
        self.clearable = clearable
        self.onClear = onClear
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

    /// What the control in the field does, while there is a choice to take away.
    private var clear: (() -> Void)? {
        let hasChoice = multipleValues.map { !$0.wrappedValue.isEmpty }
            ?? (singleValue?.wrappedValue != nil)
        guard clearable, hasChoice else { return nil }
        return {
            singleValue?.wrappedValue = nil
            multipleValues?.wrappedValue = []
            onClear?()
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
            trailingIcon: .chevronDown,
            clear: clear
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
