import SwiftUI

/// Toggleable checkbox supporting unchecked, checked, and indeterminate states.
public struct AcmeCheckbox: View {
    private let label: String
    @Binding private var checked: Bool
    private let indeterminate: Bool
    private let disabled: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled

    public init(
        _ label: String,
        checked: Binding<Bool>,
        indeterminate: Bool = false,
        disabled: Bool = false
    ) {
        self.label = label
        self._checked = checked
        self.indeterminate = indeterminate
        self.disabled = disabled
    }

    public var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let filled = checked || indeterminate
        let boxSide = theme.sizes.checkbox
        let shape = RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)

        SwiftUI.Button {
            checked.toggle()
        } label: {
            HStack(spacing: theme.space.s2_5) {
                ZStack {
                    shape.fill(
                        inactive
                            ? c.checkboxDisabledBackground
                            : (filled ? c.checkboxBackgroundChecked : .clear)
                    )
                    if !filled {
                        shape.strokeBorder(
                            inactive ? c.checkboxDisabledBackground : c.checkboxBorder,
                            lineWidth: theme.border.widthThick
                        )
                    }
                    if indeterminate {
                        AcmeIcon(
                            .minus,
                            size: .xs,
                            color: inactive ? c.checkboxDisabledMark : c.checkboxMark
                        )
                    } else if checked {
                        AcmeIcon(
                            .check,
                            size: .xs,
                            color: inactive ? c.checkboxDisabledMark : c.checkboxMark
                        )
                    }
                }
                .frame(width: boxSide, height: boxSide)

                AcmeText(
                    label,
                    variant: .body,
                    tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
            }
            .frame(minHeight: theme.sizes.targetMin)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(inactive)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityValue(indeterminate ? "Mixed" : (checked ? "Checked" : "Unchecked"))
        .accessibilityAddTraits(.isButton)
    }
}
