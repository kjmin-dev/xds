import AcmeUI
import SwiftUI

public struct SizesSection: View {
    @Environment(\.acmeTheme) private var theme

    public init() {}

    public var body: some View {
        let s = theme.sizes
        let c = theme.colors
        let rows: [(String, CGFloat)] = [
            ("control.sm", s.controlSm),
            ("control.md", s.controlMd),
            ("control.lg", s.controlLg),
            ("target.min", s.targetMin),
            ("bar", s.bar),
        ]

        PreviewSection("Sizes", description: "Touch control dimensions.") {
            VStack(alignment: .leading, spacing: theme.space.s2) {
                ForEach(rows, id: \.0) { name, value in
                    HStack(spacing: theme.space.s3) {
                        AcmeText(name, variant: .label, tone: .secondary)
                            .frame(width: 96, alignment: .leading)
                        RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                            .fill(c.accentSubtle)
                            .overlay(
                                RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                                    .strokeBorder(c.accentDefault, lineWidth: theme.border.widthThin)
                            )
                            .frame(width: value * 3, height: theme.space.s4)
                        AcmeText("\(Int(value))pt", variant: .footnote, tone: .secondary)
                    }
                }
            }
        }
    }
}
