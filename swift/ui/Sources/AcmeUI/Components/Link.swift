import SwiftUI

/// Navigational link in accent color, optionally opening an external URL or custom action.
public struct AcmeLink: View {
    private let label: String
    private let href: URL?
    private let external: Bool
    private let disabled: Bool
    private let action: (() -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.openURL) private var openURL
    @Environment(\.isEnabled) private var isEnabled

    public init(
        _ label: String,
        href: URL? = nil,
        external: Bool = false,
        disabled: Bool = false,
        action: (() -> Void)? = nil
    ) {
        self.label = label
        self.href = href
        self.external = external
        self.disabled = disabled
        self.action = action
    }

    public var body: some View {
        let inactive = disabled || !isEnabled
        SwiftUI.Button {
            if let action {
                action()
            } else if let href {
                openURL(href)
            }
        } label: {
            EmptyView()
        }
        .buttonStyle(
            LinkStyle(
                label: label,
                external: external,
                inactive: inactive,
                theme: theme
            )
        )
        .disabled(inactive)
        .accessibilityLabel(label)
        .accessibilityAddTraits(.isLink)
    }
}

private struct LinkStyle: ButtonStyle {
    let label: String
    let external: Bool
    let inactive: Bool
    let theme: AcmeThemeData

    func makeBody(configuration: Configuration) -> some View {
        let c = theme.colors
        let color = inactive
            ? c.linkDisabledText
            : (configuration.isPressed ? c.linkTextPressed : c.linkText)
        HStack(spacing: theme.space.s1) {
            AcmeText.styled(label, variant: .body, tone: .inherit, color: color)
                .underline(!inactive)
            if external {
                AcmeIcon(.externalLink, size: .xs, color: color)
            }
        }
        .frame(minHeight: theme.sizes.targetMin)
        .contentShape(Rectangle())
    }
}
