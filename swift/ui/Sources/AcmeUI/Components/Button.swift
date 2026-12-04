import SwiftUI

public enum ButtonVariant: String, Sendable, Hashable, CaseIterable {
    case primary
    case secondary
    case ghost
    case danger
}

public enum ControlSize: String, Sendable, Hashable, CaseIterable {
    case sm
    case md
    case lg
}

struct ButtonLook {
    let background: Color
    let pressed: Color
    let text: Color
}

func resolveButtonLook(_ c: ColorTokens, variant: ButtonVariant, selected: Bool) -> ButtonLook {
    if selected, variant == .secondary || variant == .ghost {
        return ButtonLook(
            background: c.buttonSelectedBackground,
            pressed: c.buttonSelectedBackgroundPressed,
            text: c.buttonSelectedText
        )
    }
    switch variant {
    case .primary:
        return ButtonLook(
            background: c.buttonPrimaryBackground,
            pressed: c.buttonPrimaryBackgroundPressed,
            text: c.buttonPrimaryText
        )
    case .secondary:
        return ButtonLook(
            background: c.buttonSecondaryBackground,
            pressed: c.buttonSecondaryBackgroundPressed,
            text: c.buttonSecondaryText
        )
    case .ghost:
        return ButtonLook(
            background: .clear,
            pressed: c.buttonGhostBackgroundPressed,
            text: c.buttonGhostText
        )
    case .danger:
        return ButtonLook(
            background: c.buttonDangerBackground,
            pressed: c.buttonDangerBackgroundPressed,
            text: c.buttonDangerText
        )
    }
}

struct AcmeActionButtonStyle: ButtonStyle {
    let theme: AcmeThemeData
    let variant: ButtonVariant
    let size: ControlSize
    let inactive: Bool
    let selected: Bool
    let fullWidth: Bool
    let iconOnly: Bool

    func makeBody(configuration: Configuration) -> some View {
        let c = theme.colors
        let isPressed = configuration.isPressed && !inactive
        let look = resolveButtonLook(c, variant: variant, selected: selected && !inactive)
        let height: CGFloat = switch size {
        case .sm: theme.sizes.controlSm
        case .md: theme.sizes.controlMd
        case .lg: theme.sizes.controlLg
        }
        let horizontalPadding: CGFloat = switch size {
        case .sm: theme.space.s3
        case .md: theme.space.s4
        case .lg: theme.space.s6
        }
        let fill: Color = inactive
            ? (variant == .ghost ? .clear : c.buttonDisabledBackground)
            : (isPressed ? look.pressed : look.background)
        let borderColor: Color? = inactive
            ? nil
            : (selected && (variant == .secondary || variant == .ghost))
                ? c.buttonSelectedBorder
                : (variant == .secondary ? c.buttonSecondaryBorder : nil)
        let isPill = theme.sizes.buttonRadius >= height / 2

        let visual = configuration.label
            .padding(.horizontal, iconOnly ? 0 : horizontalPadding)
            .frame(
                minWidth: height,
                maxWidth: iconOnly ? height : (fullWidth ? .infinity : nil),
                minHeight: height,
                maxHeight: iconOnly ? height : nil
            )
            .background {
                Group {
                    if isPill {
                        Capsule(style: .circular).fill(fill)
                    } else {
                        RoundedRectangle(cornerRadius: theme.sizes.buttonRadius, style: .continuous)
                            .fill(fill)
                    }
                }
                .modifier(
                    OptionalShadowModifier(
                        enabled: variant != .ghost && !inactive,
                        shadow: theme.shadow.subtle
                    )
                )
            }
            .overlay {
                if let borderColor {
                    if isPill {
                        Capsule(style: .circular)
                            .strokeBorder(borderColor, lineWidth: theme.border.widthThin)
                    } else {
                        RoundedRectangle(cornerRadius: theme.sizes.buttonRadius, style: .continuous)
                            .strokeBorder(borderColor, lineWidth: theme.border.widthThin)
                    }
                }
            }
            .scaleEffect(isPressed ? theme.motion.pressScale : 1)
            .animation(
                theme.animation(theme.motion.easingStandard, duration: theme.motion.durationFast),
                value: isPressed
            )

        // Ensure touch hit area meets `size.targetMin` even for `sm` controls.
        visual
            .frame(minWidth: theme.sizes.targetMin, minHeight: theme.sizes.targetMin)
            .contentShape(Rectangle())
    }
}

private struct OptionalShadowModifier: ViewModifier {
    let enabled: Bool
    let shadow: ShadowToken

    func body(content: Content) -> some View {
        if enabled {
            content.acmeShadow(shadow)
        } else {
            content
        }
    }
}

/// Primary action button supporting variants, sizes, icons, loading, selected, and full-width layout.
public struct AcmeButton: View {
    private let label: String
    private let variant: ButtonVariant?
    private let size: ControlSize?
    private let disabled: Bool
    private let loading: Bool
    private let fullWidth: Bool
    private let selected: Bool?
    private let iconStart: IconName?
    private let iconEnd: IconName?
    private let action: () -> Void

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.isEnabled) private var isEnabled

    public init(
        _ label: String,
        variant: ButtonVariant? = nil,
        size: ControlSize? = nil,
        disabled: Bool = false,
        loading: Bool = false,
        fullWidth: Bool = false,
        selected: Bool? = nil,
        iconStart: IconName? = nil,
        iconEnd: IconName? = nil,
        action: @escaping () -> Void
    ) {
        self.label = label
        self.variant = variant
        self.size = size
        self.disabled = disabled
        self.loading = loading
        self.fullWidth = fullWidth
        self.selected = selected
        self.iconStart = iconStart
        self.iconEnd = iconEnd
        self.action = action
    }

    public var body: some View {
        let resolvedVariant = variant ?? defaults.button.variant ?? .secondary
        let resolvedSize = size ?? defaults.button.size ?? .md
        let inactive = disabled || !isEnabled
        let on = selected == true && !inactive
        let c = theme.colors
        let look = resolveButtonLook(c, variant: resolvedVariant, selected: on)
        let foreground = inactive ? c.buttonDisabledText : look.text
        let iconSize: IconSize = resolvedSize == .lg ? .md : .sm
        let textVariant: TextVariant = resolvedSize == .lg ? .bodyStrong : .label

        SwiftUI.Button(action: action) {
            HStack(spacing: theme.space.s2) {
                if loading {
                    AcmeSpinner(size: .sm, color: foreground)
                } else if let iconStart {
                    AcmeIcon(iconStart, size: iconSize, color: foreground, filled: on)
                }
                AcmeText(label, variant: textVariant, tone: .inherit, color: foreground, lineLimit: 1)
                if let iconEnd {
                    AcmeIcon(iconEnd, size: iconSize, color: foreground)
                }
            }
        }
        .buttonStyle(
            AcmeActionButtonStyle(
                theme: theme,
                variant: resolvedVariant,
                size: resolvedSize,
                inactive: inactive,
                selected: on,
                fullWidth: fullWidth,
                iconOnly: false
            )
        )
        .disabled(inactive || loading)
        .accessibilityLabel(label)
        .accessibilityValue(loading ? "Loading" : "")
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}
