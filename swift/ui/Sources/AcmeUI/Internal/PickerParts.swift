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
