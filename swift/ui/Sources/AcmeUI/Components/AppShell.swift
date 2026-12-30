import SwiftUI

/// How much room an app shell has, by its own width: under 600, under 840, and from there on.
public enum AcmeAppShellSizeClass: String, Sendable, Hashable, CaseIterable {
    /// Measures the shell. The shell reports one of the others.
    case auto
    case compact
    case medium
    case expanded

    static func measured(_ width: CGFloat) -> AcmeAppShellSizeClass {
        if width < 600 { return .compact }
        return width < 840 ? .medium : .expanded
    }
}

/// Adaptive application shell: the top bar and the main content with the tab bar where there is
/// little room, the navigation rail where there is more, and the sidebar where there is plenty.
/// The drawer opens over it.
public struct AcmeAppShell<Content: View>: View {
    private let title: String?
    private let topBar: AnyView?
    private let sidebar: AnyView?
    private let navigationRail: AnyView?
    private let tabBar: AnyView?
    private let drawer: AnyView?
    private let drawerOpen: Bool
    private let sizeClass: AcmeAppShellSizeClass
    private let onDrawerOpenChange: ((Bool) -> Void)?
    private let onSizeClassChange: ((AcmeAppShellSizeClass) -> Void)?
    private let content: () -> Content

    @State private var measured: AcmeAppShellSizeClass?
    @State private var focus = ModalFocus()
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.acmeLabels) private var labels
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.layoutDirection) private var layoutDirection
    @Environment(\.acmeGlassBlurOverride) private var glassBlurOverride
    @Environment(\.acmeGlassSheetCoordinator) private var sheetCoordinator
    @Environment(\.acmeInlineOverlays) private var inlineOverlays

    public init(
        title: String? = nil,
        topBar: AnyView? = nil,
        sidebar: AnyView? = nil,
        navigationRail: AnyView? = nil,
        tabBar: AnyView? = nil,
        drawer: AnyView? = nil,
        drawerOpen: Bool = false,
        sizeClass: AcmeAppShellSizeClass = .auto,
        onDrawerOpenChange: ((Bool) -> Void)? = nil,
        onSizeClassChange: ((AcmeAppShellSizeClass) -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.title = title
        self.topBar = topBar
        self.sidebar = sidebar
        self.navigationRail = navigationRail
        self.tabBar = tabBar
        self.drawer = drawer
        self.drawerOpen = drawerOpen
        self.sizeClass = sizeClass
        self.onDrawerOpenChange = onDrawerOpenChange
        self.onSizeClassChange = onSizeClassChange
        self.content = content
    }

    /// Nil until the shell has been measured.
    private var resolved: AcmeAppShellSizeClass? {
        sizeClass == .auto ? measured : sizeClass
    }

    /// What stands beside the content. An app that gives one of the two has it in both sizes.
    private var side: AnyView? {
        switch resolved {
        case .medium: navigationRail ?? sidebar
        case .expanded: sidebar ?? navigationRail
        default: nil
        }
    }

    /// An app that has only a tab bar is not left without its navigation.
    private var bottom: AnyView? {
        let hasSide = sidebar != nil || navigationRail != nil
        return resolved == .compact || (resolved != nil && !hasSide) ? tabBar : nil
    }

    /// The app's own, or the sidebar that a compact shell without a tab bar has no room for.
    private var shownDrawer: AnyView? {
        drawer ?? (resolved == .compact && tabBar == nil ? sidebar : nil)
    }

    public var body: some View {
        let c = theme.colors
        let shownDrawer = shownDrawer
        let drawerShown = drawerOpen && shownDrawer != nil

        VStack(spacing: 0) {
            if let topBar {
                topBar
            } else if let title, !title.isEmpty {
                AcmeTopBar(title: title, surface: .solid)
            }

            HStack(alignment: .top, spacing: 0) {
                if let side {
                    side
                        .accessibilityElement(children: .contain)
                        .accessibilityLabel(labels.navigation)
                }
                // In the same place in every size class, so that it keeps its state.
                content()
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)

            if let bottom {
                bottom
                    .accessibilityElement(children: .contain)
                    .accessibilityLabel(labels.navigation)
            }
        }
        // Reaches under the status bar and the home indicator, where the content does not.
        .background(c.backgroundBase)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width in
            // A shell that is not shown has no size of its own.
            if width > 0 { measured = .measured(width) }
        }
        .onChange(of: resolved, initial: true) { _, now in
            if let now { onSizeClassChange?(now) }
        }
        .acmeOverlayPresentation(
            isPresented: drawerShown,
            inline: inlineOverlays,
            theme: theme,
            defaults: defaults,
            labels: labels,
            colorScheme: colorScheme,
            layoutDirection: layoutDirection,
            glassBlurOverride: glassBlurOverride,
            sheetCoordinator: sheetCoordinator
        ) {
            AppShellDrawer(label: labels.navigation, closeLabel: labels.close, focus: focus) {
                onDrawerOpenChange?(false)
            } content: {
                shownDrawer.environment(\.acmeInShellDrawer, true)
            }
        }
        .onChange(of: drawerShown, initial: true) { was, now in
            if now { focus.opens() } else if was { focus.closes() }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title ?? "")
    }
}

/// The drawer over a dimmed app, at its leading edge.
private struct AppShellDrawer<Content: View>: View {
    let label: String
    let closeLabel: String
    let focus: ModalFocus
    let onClose: () -> Void
    @ViewBuilder let content: () -> Content

    @State private var entered = false
    @Environment(\.acmeTheme) private var theme

    var body: some View {
        let c = theme.colors
        let width = theme.space.s16 * 5

        ZStack(alignment: .leading) {
            c.scrim
                .ignoresSafeArea()
                .opacity(entered ? 1 : 0)
                .onTapGesture(perform: onClose)
                .accessibilityElement()
                .accessibilityLabel(closeLabel)
                .accessibilityAddTraits(.isButton)
                .accessibilityAction(.default, onClose)
                .accessibilitySortPriority(-1)

            VStack(alignment: .leading, spacing: 0) {
                content()
            }
            .frame(maxWidth: width, maxHeight: .infinity, alignment: .topLeading)
            .background(c.backgroundSurface)
            .overlay(alignment: .trailing) {
                Rectangle()
                    .fill(c.borderDefault)
                    .frame(width: theme.border.widthThin)
                    .ignoresSafeArea()
            }
            // Leaves some of the app in sight, to press to close it.
            .padding(.trailing, theme.sizes.targetMin)
            .offset(x: entered ? 0 : -width)
        }
        // With the scrim in it: what is beside a modal element is out of reach.
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
        .accessibilityAddTraits(.isModal)
        .accessibilityAction(.escape, onClose)
        .background {
            // Escape on a hardware keyboard.
            SwiftUI.Button("", action: onClose)
                .keyboardShortcut(.cancelAction)
                .opacity(0)
                .accessibilityHidden(true)
        }
        .onAppear {
            focus.enters()
            withAnimation(
                theme.animation(theme.motion.easingEnter, duration: theme.motion.durationSlow)
            ) {
                entered = true
            }
        }
    }
}
