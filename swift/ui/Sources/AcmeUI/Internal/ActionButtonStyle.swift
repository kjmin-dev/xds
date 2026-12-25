import SwiftUI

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
