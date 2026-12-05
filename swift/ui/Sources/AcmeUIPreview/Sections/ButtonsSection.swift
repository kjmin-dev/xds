import AcmeUI
import SwiftUI

public struct ButtonsSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var toggled = true
    private let extraVariants: [CustomButtonVariant]

    public init(extraVariants: [CustomButtonVariant] = []) {
        self.extraVariants = extraVariants
    }

    public var body: some View {
        PreviewSection("Buttons", description: "Variants, sizes, states, and icon buttons.") {
            VStack(alignment: .leading, spacing: theme.space.s3) {
                HStack(spacing: theme.space.s2) {
                    AcmeButton("Primary", variant: .primary) {}
                    AcmeButton("Secondary", variant: .secondary) {}
                }
                HStack(spacing: theme.space.s2) {
                    AcmeButton("Ghost", variant: .ghost) {}
                    AcmeButton("Danger", variant: .danger) {}
                }
                HStack(spacing: theme.space.s2) {
                    AcmeButton("Small", variant: .primary, size: .sm) {}
                    AcmeButton("Medium", variant: .primary, size: .md) {}
                    AcmeButton("Large", variant: .primary, size: .lg) {}
                }
                HStack(spacing: theme.space.s2) {
                    AcmeButton("Leading", variant: .secondary, iconStart: .plus) {}
                    AcmeButton("Selected", variant: .secondary, selected: toggled) {
                        toggled.toggle()
                    }
                }
                HStack(spacing: theme.space.s2) {
                    AcmeButton("Loading", variant: .primary, loading: true) {}
                    AcmeButton("Disabled", variant: .secondary, disabled: true) {}
                }
                AcmeButton("Full width", variant: .primary, fullWidth: true) {}
                HStack(spacing: theme.space.s2) {
                    AcmeIconButton(icon: .heart, label: "Like", variant: .primary, size: .md) {}
                    AcmeIconButton(icon: .bookmark, label: "Save", variant: .secondary, selected: true) {}
                    AcmeIconButton(icon: .settings, label: "Settings", variant: .ghost) {}
                    AcmeIconButton(icon: .trash, label: "Delete", variant: .danger) {}
                }
                ForEach(extraVariants, id: \.name) { variant in
                    VStack(alignment: .leading, spacing: theme.space.s2) {
                        HStack(spacing: theme.space.s2) {
                            AcmeButton(variant.name, variant: variant, size: .sm) {}
                            AcmeButton(variant.name, variant: variant, size: .md) {}
                            AcmeButton("Off", variant: variant, disabled: true) {}
                        }
                        HStack(spacing: theme.space.s2) {
                            AcmeButton("Saving", variant: variant, loading: true) {}
                            AcmeIconButton(icon: .star, label: variant.name, variant: variant) {}
                        }
                    }
                }
            }
        }
    }
}
