import AcmeUI
import SwiftUI

public struct ColorsSection: View {
    @Environment(\.acmeTheme) private var theme

    public init() {}

    public var body: some View {
        let c = theme.colors
        let swatches: [(String, Color)] = [
            ("background.base", c.backgroundBase),
            ("background.surface", c.backgroundSurface),
            ("background.raised", c.backgroundRaised),
            ("text.primary", c.textPrimary),
            ("text.secondary", c.textSecondary),
            ("accent.default", c.accentDefault),
            ("accent.subtle", c.accentSubtle),
            ("status.success", c.statusSuccess),
            ("status.warning", c.statusWarning),
            ("status.danger", c.statusDanger),
            ("status.info", c.statusInfo),
            ("border.strong", c.borderStrong),
        ]

        PreviewSection("Colors", description: "Semantic and status color tokens.") {
            LazyVGrid(
                columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())],
                spacing: theme.space.s2
            ) {
                ForEach(swatches, id: \.0) { name, color in
                    VStack(alignment: .leading, spacing: theme.space.s1) {
                        RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                            .fill(color)
                            .frame(height: theme.sizes.controlSm)
                            .overlay(
                                RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                                    .strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin)
                            )
                        AcmeText(name, variant: .footnote, tone: .secondary, lineLimit: 1)
                    }
                }
            }
        }
    }
}
