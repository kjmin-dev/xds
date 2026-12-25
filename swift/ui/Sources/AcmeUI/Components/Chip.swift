import SwiftUI

/// Compact filter or selection pill with optional leading icon.
public struct AcmeChip: View {
    private let label: String
    private let variant: ChipVariantStyle?
    private let iconStart: IconName?
    private let selected: Bool
    private let disabled: Bool
    private let action: () -> Void

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.isEnabled) private var isEnabled

    public init(
        _ label: String,
        variant: ChipVariantStyle? = nil,
        iconStart: IconName? = nil,
        selected: Bool = false,
        disabled: Bool = false,
        action: @escaping () -> Void
    ) {
        self.label = label
        self.variant = variant
        self.iconStart = iconStart
        self.selected = selected
        self.disabled = disabled
        self.action = action
    }

    public init(
        _ label: String,
        variant: CustomChipVariant,
        iconStart: IconName? = nil,
        selected: Bool = false,
        disabled: Bool = false,
        action: @escaping () -> Void
    ) {
        self.init(
            label,
            variant: .custom(variant),
            iconStart: iconStart,
            selected: selected,
            disabled: disabled,
            action: action
        )
    }

    public var body: some View {
        let inactive = disabled || !isEnabled
        let effectiveVariant = variant ?? defaults.chip.resolvedVariant() ?? .builtIn(.standard)
        let resolved = resolveChipAppearance(effectiveVariant, theme: theme)
        SwiftUI.Button(action: action) {
            EmptyView()
        }
        .buttonStyle(
            ChipButtonStyle(
                label: label,
                iconStart: iconStart,
                selected: selected,
                inactive: inactive,
                theme: theme,
                resolved: resolved
            )
        )
        .disabled(inactive)
        .accessibilityLabel(label)
        .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
    }
}

private struct ChipButtonStyle: ButtonStyle {
    let label: String
    let iconStart: IconName?
    let selected: Bool
    let inactive: Bool
    let theme: AcmeThemeData
    let resolved: ResolvedChipAppearance

    func makeBody(configuration: Configuration) -> some View {
        let pressed = configuration.isPressed && !inactive
        let background: Color = inactive
            ? resolved.disabledBackground
            : selected
                ? (pressed ? resolved.selectedPressedBackground : resolved.selectedBackground)
                : (pressed ? resolved.pressedBackground : resolved.background)
        let foreground: Color = inactive
            ? resolved.disabledForeground
            : (selected ? resolved.selectedForeground : resolved.foreground)
        let borderColor: Color? = inactive
            ? resolved.disabledBorderColor
            : selected
                ? resolved.selectedBorderColor
                : (pressed ? resolved.pressedBorderColor : resolved.borderColor)

        HStack(spacing: theme.space.s1_5) {
            if let iconStart {
                AcmeIcon(iconStart, size: .xs, color: foreground, filled: selected && !inactive)
            }
            AcmeText.styled(label, variant: .label, tone: .inherit, color: foreground, lineLimit: 1)
        }
        .padding(.horizontal, theme.space.s3)
        .frame(minHeight: theme.sizes.chip)
        .background {
            if resolved.isCapsule {
                Capsule().fill(background)
            } else {
                RoundedRectangle(cornerRadius: resolved.radius, style: .continuous).fill(background)
            }
        }
        .overlay {
            if let borderColor {
                if resolved.isCapsule {
                    Capsule().strokeBorder(borderColor, lineWidth: resolved.borderWidth)
                } else {
                    RoundedRectangle(cornerRadius: resolved.radius, style: .continuous)
                        .strokeBorder(borderColor, lineWidth: resolved.borderWidth)
                }
            }
        }
        .frame(minHeight: theme.sizes.targetMin)
        .contentShape(Rectangle())
    }
}
