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

struct AcmeActionButtonStyle: ButtonStyle {
    let theme: AcmeThemeData
    let variant: ButtonVariantStyle
    let size: ControlSize
    let inactive: Bool
    let selected: Bool
    let fullWidth: Bool
    let iconOnly: Bool

    func makeBody(configuration: Configuration) -> some View {
        let isPressed = configuration.isPressed && !inactive
        let appearance = resolveButtonAppearance(variant, theme: theme)
        let selectedSpec = appearance.selected
        let on = selected && !inactive && selectedSpec != nil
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
        let fill: Color = if inactive {
            appearance.disabledBackground
        } else if let selectedSpec, on {
            isPressed ? selectedSpec.pressed : selectedSpec.background
        } else {
            isPressed ? appearance.pressedBackground : appearance.background
        }
        let borderColor: Color? = if inactive {
            appearance.disabledBorderColor
        } else if let selectedSpec, on {
            selectedSpec.borderColor
        } else {
            isPressed ? appearance.pressedBorderColor : appearance.borderColor
        }
        let borderWidth = appearance.borderWidth > 0 ? appearance.borderWidth : theme.border.widthThin
        let shadowToken: ShadowToken? = if inactive {
            nil
        } else if let selectedSpec, on {
            selectedSpec.shadow
        } else {
            isPressed ? appearance.pressedShadow : appearance.shadow
        }
        let isPill = appearance.radius >= height / 2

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
                        RoundedRectangle(cornerRadius: appearance.radius, style: .continuous)
                            .fill(fill)
                    }
                }
                .modifier(OptionalShadowModifier(shadow: shadowToken))
            }
            .overlay {
                if let borderColor {
                    if isPill {
                        Capsule(style: .circular)
                            .strokeBorder(borderColor, lineWidth: borderWidth)
                    } else {
                        RoundedRectangle(cornerRadius: appearance.radius, style: .continuous)
                            .strokeBorder(borderColor, lineWidth: borderWidth)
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
    let shadow: ShadowToken?

    func body(content: Content) -> some View {
        if let shadow {
            content.acmeShadow(shadow)
        } else {
            content
        }
    }
}

/// Primary action button supporting built-in and custom variants, sizes, icons, loading,
/// selected, and full-width layout.
public struct AcmeButton: View {
    private let label: String
    private let variant: ButtonVariantStyle?
    private let size: ControlSize?
    private let disabled: Bool
    private let loading: Bool
    private let fullWidth: Bool
    private let selected: Bool?
    private let iconStart: IconName?
    private let iconEnd: IconName?
    private let action: () -> Void

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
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
        self.variant = variant.map(ButtonVariantStyle.builtIn)
        self.size = size
        self.disabled = disabled
        self.loading = loading
        self.fullWidth = fullWidth
        self.selected = selected
        self.iconStart = iconStart
        self.iconEnd = iconEnd
        self.action = action
    }

    public init(
        _ label: String,
        variant: CustomButtonVariant,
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
        self.variant = .custom(variant)
        self.size = size
        self.disabled = disabled
        self.loading = loading
        self.fullWidth = fullWidth
        self.selected = selected
        self.iconStart = iconStart
        self.iconEnd = iconEnd
        self.action = action
    }

    public init(
        _ label: String,
        variant: ButtonVariantStyle,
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
        let resolvedVariant = variant ?? defaults.button.resolvedVariant() ?? .builtIn(.secondary)
        let resolvedSize = size ?? defaults.button.size ?? .md
        let inactive = disabled || !isEnabled
        let appearance = resolveButtonAppearance(resolvedVariant, theme: theme)
        let selectedSpec = appearance.selected
        let on = selected == true && !inactive
        let held = on && selectedSpec != nil
        let fillIcon = held && (selectedSpec?.fillIcon ?? false)
        let foreground: Color = if inactive {
            appearance.disabledForeground
        } else if let selectedSpec, held {
            selectedSpec.foreground
        } else {
            appearance.foreground
        }
        let iconSize: IconSize = resolvedSize == .lg ? .md : .sm
        let textVariant: TextVariant = resolvedSize == .lg ? .bodyStrong : .label

        SwiftUI.Button(action: action) {
            HStack(spacing: theme.space.s2) {
                if loading {
                    AcmeSpinner(size: .sm, color: foreground)
                } else if let iconStart {
                    AcmeIcon(iconStart, size: iconSize, color: foreground, filled: fillIcon)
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
        .accessibilityValue(loading ? labels.stateLoading : "")
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}
