import AcmeUI
import SwiftUI

public struct ButtonsSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var toggled = true

    public init() {}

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
            }
        }
    }
}
