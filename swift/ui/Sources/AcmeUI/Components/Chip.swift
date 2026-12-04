import SwiftUI

/// Compact filter or selection pill with optional leading icon.
public struct AcmeChip: View {
    private let label: String
    private let iconStart: IconName?
    private let selected: Bool
    private let disabled: Bool
    private let action: () -> Void

    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled

    public init(
        _ label: String,
        iconStart: IconName? = nil,
        selected: Bool = false,
        disabled: Bool = false,
        action: @escaping () -> Void
    ) {
        self.label = label
        self.iconStart = iconStart
        self.selected = selected
        self.disabled = disabled
        self.action = action
    }

    public var body: some View {
        let inactive = disabled || !isEnabled
        SwiftUI.Button(action: action) {
            EmptyView()
        }
        .buttonStyle(
            ChipButtonStyle(
                label: label,
                iconStart: iconStart,
                selected: selected,
                inactive: inactive,
                theme: theme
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

    func makeBody(configuration: Configuration) -> some View {
        let c = theme.colors
        let pressed = configuration.isPressed && !inactive
        let background: Color = inactive
            ? c.chipDisabledBackground
            : selected
                ? (pressed ? c.chipSelectedBackgroundPressed : c.chipSelectedBackground)
                : (pressed ? c.chipBackgroundPressed : c.chipBackground)
        let foreground: Color = inactive
            ? c.chipDisabledText
            : (selected ? c.chipSelectedText : c.chipText)

        HStack(spacing: theme.space.s1_5) {
            if let iconStart {
                AcmeIcon(iconStart, size: .xs, color: foreground, filled: selected && !inactive)
            }
            AcmeText(label, variant: .label, tone: .inherit, color: foreground, lineLimit: 1)
        }
        .padding(.horizontal, theme.space.s3)
        .frame(minHeight: theme.sizes.chip)
        .background(Capsule().fill(background))
        .overlay {
            if selected && !inactive {
                Capsule().strokeBorder(c.chipSelectedBorder, lineWidth: theme.border.widthThin)
            }
        }
        .frame(minHeight: theme.sizes.targetMin)
        .contentShape(Rectangle())
    }
}
