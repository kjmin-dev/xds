import SwiftUI

public enum BannerTone: String, Sendable, Hashable, CaseIterable {
    case info
    case success
    case warning
    case danger

    /// The mark of the tone, in a Banner and in a Toast: each has its own, so the tone does not
    /// depend on color.
    public var icon: IconName {
        switch self {
        case .info: .info
        case .success: .circleCheck
        case .warning: .triangleAlert
        case .danger: .circleAlert
        }
    }
}

public struct BannerAction {
    public let label: String
    public let onPress: () -> Void

    public init(label: String, onPress: @escaping () -> Void) {
        self.label = label
        self.onPress = onPress
    }
}

/// Inline status banner with tone icon, optional title, message, action button, and dismiss button.
public struct AcmeBanner: View {
    private let message: String
    private let title: String?
    private let tone: BannerToneStyle?
    private let action: BannerAction?
    private let onDismiss: (() -> Void)?
    private let dismissLabel: String?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.acmeLabels) private var labels

    public init(
        _ message: String,
        title: String? = nil,
        tone: BannerTone? = nil,
        action: BannerAction? = nil,
        onDismiss: (() -> Void)? = nil,
        dismissLabel: String? = nil
    ) {
        self.message = message
        self.title = title
        self.tone = tone.map(BannerToneStyle.builtIn)
        self.action = action
        self.onDismiss = onDismiss
        self.dismissLabel = dismissLabel
    }

    public init(
        _ message: String,
        title: String? = nil,
        tone: CustomBannerTone,
        action: BannerAction? = nil,
        onDismiss: (() -> Void)? = nil,
        dismissLabel: String? = nil
    ) {
        self.message = message
        self.title = title
        self.tone = .custom(tone)
        self.action = action
        self.onDismiss = onDismiss
        self.dismissLabel = dismissLabel
    }

    public init(
        _ message: String,
        title: String? = nil,
        tone: BannerToneStyle,
        action: BannerAction? = nil,
        onDismiss: (() -> Void)? = nil,
        dismissLabel: String? = nil
    ) {
        self.message = message
        self.title = title
        self.tone = tone
        self.action = action
        self.onDismiss = onDismiss
        self.dismissLabel = dismissLabel
    }

    private var resolvedTone: BannerToneStyle {
        tone ?? defaults.banner.resolvedTone() ?? .builtIn(.info)
    }

    public var body: some View {
        let look = resolveBannerAppearance(resolvedTone, theme: theme)
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        HStack(alignment: .top, spacing: theme.space.s3) {
            AcmeIcon(look.base.icon, size: .md, color: look.accent)
                .padding(.top, theme.space.s0_5)

            VStack(alignment: .leading, spacing: theme.space.s1) {
                if let title {
                    AcmeText.styled(title, variant: .bodyStrong, tone: .inherit, color: look.foreground)
                }
                AcmeText.styled(message, variant: .detail, tone: .inherit, color: look.foreground)
                if let action {
                    AcmeButton(action.label, variant: .secondary, size: .sm, action: action.onPress)
                        .padding(.top, theme.space.s1)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            if let onDismiss {
                AcmeIconButton(
                    icon: .x,
                    label: dismissLabel ?? labels.dismiss,
                    variant: .ghost,
                    size: .sm,
                    action: onDismiss
                )
            }
        }
        .padding(theme.space.s3)
        .background(shape.fill(look.background))
        .overlay {
            if let borderColor = look.borderColor, look.borderWidth > 0 {
                shape.strokeBorder(borderColor, lineWidth: look.borderWidth)
            }
        }
        .accessibilityElement(children: .contain)
    }
}
