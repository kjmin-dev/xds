import SwiftUI

/// Responsive application layout shell organizing top bar, sidebar, navigation rail, tab bar,
/// optional drawer, and primary content.
public struct AcmeAppShell<Content: View>: View {
    private let title: String?
    private let topBar: AnyView?
    private let sidebar: AnyView?
    private let navigationRail: AnyView?
    private let tabBar: AnyView?
    private let drawer: AnyView?
    private let drawerOpen: Bool
    private let onDrawerOpenChange: ((Bool) -> Void)?
    private let content: () -> Content

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        title: String? = nil,
        topBar: AnyView? = nil,
        sidebar: AnyView? = nil,
        navigationRail: AnyView? = nil,
        tabBar: AnyView? = nil,
        drawer: AnyView? = nil,
        drawerOpen: Bool = false,
        onDrawerOpenChange: ((Bool) -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.title = title
        self.topBar = topBar
        self.sidebar = sidebar
        self.navigationRail = navigationRail
        self.tabBar = tabBar
        self.drawer = drawer
        self.drawerOpen = drawerOpen
        self.onDrawerOpenChange = onDrawerOpenChange
        self.content = content
    }

    public var body: some View {
        let c = theme.colors

        ZStack(alignment: .leading) {
            VStack(spacing: 0) {
                if let topBar {
                    topBar
                } else if let title, !title.isEmpty {
                    AcmeTopBar(title: title, surface: .solid)
                }

                HStack(alignment: .top, spacing: 0) {
                    if let navigationRail {
                        navigationRail
                    }
                    if let sidebar {
                        sidebar
                    }
                    content()
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)

                if let tabBar {
                    tabBar
                }
            }
            .background(c.backgroundBase)

            if drawerOpen, let drawer {
                c.scrim
                    .ignoresSafeArea()
                    .onTapGesture {
                        onDrawerOpenChange?(false)
                    }
                    .accessibilityAddTraits(.isButton)
                    .accessibilityLabel(labels.close)

                VStack(alignment: .leading, spacing: 0) {
                    drawer
                }
                .frame(maxWidth: 280, maxHeight: .infinity, alignment: .topLeading)
                .background(c.backgroundSurface)
                .overlay(alignment: .trailing) {
                    Rectangle()
                        .fill(c.borderDefault)
                        .frame(width: theme.border.widthThin)
                }
                .transition(.move(edge: .leading))
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title ?? "")
    }
}
