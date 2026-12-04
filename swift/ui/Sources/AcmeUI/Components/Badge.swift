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
    private let tone: BadgeTone?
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
        self.tone = tone
        self.dot = dot
        self.icon = icon
    }

    private var resolvedTone: BadgeTone {
        tone ?? defaults.badge.tone ?? .neutral
    }

    private var palette: (background: Color, foreground: Color) {
        let c = theme.colors
        switch resolvedTone {
        case .neutral: return (c.badgeNeutralBackground, c.badgeNeutralText)
        case .accent: return (c.badgeAccentBackground, c.badgeAccentText)
        case .success: return (c.badgeSuccessBackground, c.badgeSuccessText)
        case .warning: return (c.badgeWarningBackground, c.badgeWarningText)
        case .danger: return (c.badgeDangerBackground, c.badgeDangerText)
        case .overlay: return (c.badgeOverlayBackground, c.badgeOverlayText)
        }
    }

    public var body: some View {
        let look = palette
        HStack(spacing: theme.space.s1) {
            if dot {
                Circle()
                    .fill(look.foreground)
                    .frame(width: theme.space.s1_5, height: theme.space.s1_5)
                    .accessibilityHidden(true)
            } else if let icon {
                AcmeIcon(icon, size: .xs, color: look.foreground)
            }
            AcmeText(text, variant: .footnote, tone: .inherit, color: look.foreground, lineLimit: 1)
        }
        .padding(.horizontal, theme.space.s2)
        .frame(minHeight: theme.sizes.badge)
        .background(
            RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                .fill(look.background)
        )
        .accessibilityElement(children: .combine)
    }
}
