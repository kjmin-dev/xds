import AcmeUI
import SwiftUI

public struct NavigationSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var selectedTab = "overview"
    @State private var selectedDest = "home"
    @State private var page = 3

    public init() {}

    public var body: some View {
        PreviewSection("Navigation", description: "Top bar, tab bar, tabs, breadcrumb, pagination, and links.") {
            VStack(alignment: .leading, spacing: theme.space.s3) {
                AcmeTopBar(title: "Settings", onBack: {}, surface: .solid) {
                    AcmeIconButton(icon: .search, label: "Search", variant: .ghost, size: .sm) {}
                }

                AcmeTabs(
                    items: [
                        TabItem(value: "overview", label: "Overview", icon: .house),
                        TabItem(value: "tokens", label: "Tokens", icon: .palette),
                        TabItem(value: "usage", label: "Usage", icon: .fileText),
                    ],
                    value: $selectedTab,
                    label: "Sections",
                    fullWidth: true
                )

                AcmeBreadcrumb(items: [
                    BreadcrumbItem(label: "Home", action: {}),
                    BreadcrumbItem(label: "Components", action: {}),
                    BreadcrumbItem(label: "Navigation"),
                ])

                AcmePagination(count: 12, value: $page)

                HStack(spacing: theme.space.s4) {
                    AcmeLink("Documentation", href: URL(string: "https://example.com"))
                    AcmeLink("External guide", href: URL(string: "https://example.com"), external: true)
                    AcmeLink("Disabled", disabled: true)
                }

                AcmeTabBar(
                    items: [
                        TabBarItem(value: "home", label: "Home", icon: .house),
                        TabBarItem(value: "explore", label: "Explore", icon: .compass),
                        TabBarItem(value: "alerts", label: "Alerts", icon: .bell, badgeCount: 3),
                        TabBarItem(value: "profile", label: "Profile", icon: .user),
                    ],
                    value: $selectedDest,
                    surface: .solid
                )
            }
        }
    }
}
