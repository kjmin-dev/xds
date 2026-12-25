import SwiftUI

public enum BadgeTone: String, Sendable, Hashable, CaseIterable {
    case neutral
    case accent
    case success
    case warning
    case danger
    case overlay
}

/// Compact status or metadata pill with optional leading dot or icon.
public struct AcmeBadge: View {
    private let text: String
    private let tone: BadgeToneStyle?
    private let dot: Bool
    private let icon: IconName?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        _ label: String,
        tone: BadgeTone? = nil,
        dot: Bool = false,
        icon: IconName? = nil
    ) {
        self.text = label
        self.tone = tone.map(BadgeToneStyle.builtIn)
        self.dot = dot
        self.icon = icon
    }

    public init(
        _ label: String,
        tone: CustomBadgeTone,
        dot: Bool = false,
        icon: IconName? = nil
    ) {
        self.text = label
        self.tone = .custom(tone)
        self.dot = dot
        self.icon = icon
    }

    public init(
        _ label: String,
        tone: BadgeToneStyle,
        dot: Bool = false,
        icon: IconName? = nil
    ) {
        self.text = label
        self.tone = tone
        self.dot = dot
        self.icon = icon
    }

    private var resolvedTone: BadgeToneStyle {
        tone ?? defaults.badge.resolvedTone() ?? .builtIn(.neutral)
    }

    public var body: some View {
        let look = resolveBadgeAppearance(resolvedTone, theme: theme)
        let shape = RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
        HStack(spacing: theme.space.s1) {
            if dot {
                Circle()
                    .fill(look.foreground)
                    .frame(width: theme.space.s1_5, height: theme.space.s1_5)
                    .accessibilityHidden(true)
            } else if let icon {
                AcmeIcon(icon, size: .xs, color: look.foreground)
            }
            AcmeText.styled(text, variant: .footnote, tone: .inherit, color: look.foreground, lineLimit: 1)
        }
        .padding(.horizontal, theme.space.s2)
        .frame(minHeight: theme.sizes.badge)
        .background(shape.fill(look.background))
        .overlay {
            if let borderColor = look.borderColor, look.borderWidth > 0 {
                shape.strokeBorder(borderColor, lineWidth: look.borderWidth)
            }
        }
        .accessibilityElement(children: .combine)
    }
}
