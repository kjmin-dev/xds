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
                AcmeText(
                    label,
                    variant: .label,
                    tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
            }

            SwiftUI.Button(action: action) {
                HStack(spacing: theme.space.s2) {
                    AcmeText(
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

/// Selection control opening its options as full list rows in a bottom sheet. Supports single or multiple selection.
public struct AcmeSelect<Value: Hashable & Sendable>: View {
    private let label: String?
    private let options: [SelectOption<Value>]
    private let multiple: Bool
    private let singleValue: Binding<Value?>?
    private let multipleValues: Binding<Set<Value>>?
    private let placeholder: String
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
        placeholder: String = "Select an option",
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
        placeholder: String = "Select options",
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
                    ScrollView(.vertical) {
                        LazyVStack(spacing: 0) {
                            ForEach(options) { option in
                                let selected = isSelected(option.value)
                                AcmeListRow(
                                    title: option.label,
                                    description: option.description,
                                    disabled: option.disabled,
                                    selected: selected,
                                    onPress: { select(option.value) }
                                ) {
                                    if selected {
                                        AcmeIcon(
                                            .check,
                                            size: .sm,
                                            color: theme.colors.accentDefault
                                        )
                                    }
                                }
                            }
                        }
                    }
                    .frame(maxHeight: 360)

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
