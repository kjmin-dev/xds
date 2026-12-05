import AcmeUI
import SwiftUI

public struct NavigationRailSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var solidDestination = "home"
    @State private var glassDestination = "explore"

    public init() {}

    private var items: [NavigationRailItem<String>] {
        [
            NavigationRailItem(value: "home", label: "Home", icon: .house),
            NavigationRailItem(value: "explore", label: "Explore", icon: .compass),
            NavigationRailItem(value: "alerts", label: "Alerts", icon: .bell, badgeCount: 4),
            NavigationRailItem(value: "settings", label: "Settings", icon: .settings),
        ]
    }

    public var body: some View {
        PreviewSection("NavigationRail", description: "Vertical leading navigation rail in solid and glass surfaces.") {
            VStack(alignment: .leading, spacing: theme.space.s4) {
                HStack(spacing: 0) {
                    AcmeNavigationRail(
                        items: items,
                        value: $solidDestination,
                        label: "Primary destinations",
                        surface: .solid,
                        header: {
                            AcmeIcon(.sparkles, size: .md, color: theme.colors.accentDefault)
                        },
                        footer: {
                            AcmeIconButton(
                                icon: .user,
                                label: "Account",
                                variant: .ghost,
                                size: .sm
                            ) {}
                        }
                    )

                    VStack(alignment: .leading, spacing: theme.space.s2) {
                        AcmeText("Solid rail", variant: .heading)
                        AcmeText(
                            "Active destination: \(solidDestination)",
                            variant: .detail,
                            tone: .secondary
                        )
                    }
                    .padding(theme.space.s4)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .background(theme.colors.backgroundSurface)
                }
                .frame(height: 360)
                .clipShape(RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)
                        .strokeBorder(theme.colors.borderDefault, lineWidth: theme.border.widthThin)
                )

                ZStack(alignment: .leading) {
                    LinearGradient(
                        colors: [
                            theme.colors.accentSubtle,
                            theme.colors.backgroundSurface,
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )

                    HStack(spacing: theme.space.s3) {
                        AcmeNavigationRail(
                            items: items,
                            value: $glassDestination,
                            label: "Glass destinations",
                            surface: .glass
                        )
                        .padding(theme.space.s2)

                        VStack(alignment: .leading, spacing: theme.space.s2) {
                            AcmeText("Glass rail", variant: .heading)
                            AcmeText(
                                "Active destination: \(glassDestination)",
                                variant: .detail,
                                tone: .secondary
                            )
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                        .padding(.top, theme.space.s4)
                    }
                }
                .frame(height: 290)
                .clipShape(RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)
                        .strokeBorder(theme.colors.borderDefault, lineWidth: theme.border.widthThin)
                )
            }
        }
    }
}
