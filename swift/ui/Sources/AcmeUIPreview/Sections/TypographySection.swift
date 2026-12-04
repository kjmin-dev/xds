import AcmeUI
import SwiftUI

public struct TypographySection: View {
    @Environment(\.acmeTheme) private var theme

    public init() {}

    public var body: some View {
        PreviewSection("Typography", description: "Type roles and tones.") {
            VStack(alignment: .leading, spacing: theme.space.s2) {
                ForEach(TextVariant.allCases, id: \.self) { variant in
                    AcmeText("Role: \(variant.rawValue)", variant: variant, tone: .primary)
                }
                AcmeDivider()
                HStack(spacing: theme.space.s3) {
                    AcmeText("Primary", variant: .label, tone: .primary)
                    AcmeText("Secondary", variant: .label, tone: .secondary)
                    AcmeText("Accent", variant: .label, tone: .accent)
                    AcmeText("Success", variant: .label, tone: .success)
                    AcmeText("Danger", variant: .label, tone: .danger)
                }
            }
        }
    }
}
