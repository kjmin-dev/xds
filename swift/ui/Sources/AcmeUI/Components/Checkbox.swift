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

    /// What the system's toggle stands for: two that differ are mixed. A press sets both, and is
    /// one press of this checkbox.
    private var states: [Binding<Bool>] {
        guard indeterminate else { return [$checked] }
        return [
            Binding(get: { true }, set: { _ in checked.toggle() }),
            Binding(get: { false }, set: { _ in }),
        ]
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

                AcmeText.styled(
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
        // The system's own toggle, which it reads in its language.
        .accessibilityRepresentation {
            Toggle(sources: states, isOn: \.self) {
                Text(label)
            }
            .disabled(inactive)
        }
    }
}
