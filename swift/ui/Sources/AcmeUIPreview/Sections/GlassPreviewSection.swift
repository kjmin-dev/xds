import AcmeUI
import SwiftUI

/// Dedicated glass scene showcasing blurred vs opaque fallback navigation bars and glass bottom sheet
/// over rich colored collection rows.
public struct GlassPreviewScene: View {
    private let showSheet: Bool
    private let blurEnabled: Bool
    @State private var selectedTab = "feed"
    @State private var coordinator = GlassSheetCoordinator()

    @Environment(\.acmeTheme) private var theme

    public init(showSheet: Bool = false, blurEnabled: Bool = true) {
        self.showSheet = showSheet
        self.blurEnabled = blurEnabled
    }

    public var body: some View {
        let c = theme.colors
        let rows: [(String, Color)] = [
            ("Accent surface", c.accentDefault),
            ("Success highlight", c.statusSuccess),
            ("Warning highlight", c.statusWarning),
            ("Info highlight", c.statusInfo),
            ("Danger highlight", c.statusDanger),
            ("Subtle accent", c.accentSubtle),
            ("Raised card", c.backgroundRaised),
            ("Secondary accent", c.accentPressed),
        ]

        ZStack {
            c.backgroundBase.ignoresSafeArea()

            VStack(spacing: theme.space.s3) {
                ForEach(Array(rows.enumerated()), id: \.offset) { index, row in
                    HStack(spacing: theme.space.s3) {
                        RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
                            .fill(row.1)
                            .frame(width: 48, height: 48)
                        VStack(alignment: .leading, spacing: theme.space.s0_5) {
                            AcmeText(row.0, variant: .bodyStrong, tone: .primary)
                            AcmeText("Collection item #\(index + 1)", variant: .footnote, tone: .secondary)
                        }
                        Spacer()
                    }
                    .padding(theme.space.s3)
                    .background(
                        RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)
                            .fill(c.backgroundSurface)
                    )
                }
            }
            .padding(.horizontal, theme.space.s4)

            VStack {
                AcmeTopBar(title: "Glass Bars", onBack: {}, surface: .glass) {
                    AcmeIconButton(icon: .sparkles, label: "Sparkles", variant: .ghost, size: .sm) {}
                }
                .padding(.top, theme.space.s3)
                Spacer()
                AcmeTabBar(
                    items: [
                        TabBarItem(value: "feed", label: "Feed", icon: .house),
                        TabBarItem(value: "search", label: "Search", icon: .search),
                        TabBarItem(value: "saved", label: "Saved", icon: .bookmark),
                    ],
                    value: $selectedTab,
                    surface: .glass
                )
                .padding(.bottom, theme.space.s3)
            }

            if showSheet {
                AcmeBottomSheetOverlay(
                    title: "Glass sheet",
                    surface: .glass,
                    closeLabel: "Close",
                    onDismiss: {}
                ) {
                    VStack(alignment: .leading, spacing: theme.space.s3) {
                        AcmeText(
                            "Modal sheet over dimmed backdrop with adaptive glass material.",
                            variant: .body,
                            tone: .primary
                        )
                        AcmeButton("Continue", variant: .primary, fullWidth: true) {}
                    }
                    .padding(.horizontal, theme.space.s4)
                }
            }
        }
        .environment(\.acmeGlassBlurOverride, blurEnabled)
        .environment(\.acmeGlassSheetCoordinator, coordinator)
    }
}
