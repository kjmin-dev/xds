import SwiftUI

public struct NavigationRailItem<Value: Hashable & Sendable>: Sendable, Identifiable {
    public let value: Value
    public let label: String
    public let icon: IconName
    public let badgeCount: Int?

    public var id: Value { value }

    public init(value: Value, label: String, icon: IconName, badgeCount: Int? = nil) {
        self.value = value
        self.label = label
        self.icon = icon
        self.badgeCount = badgeCount
    }
}

/// Vertical top-level navigation rail along the leading edge of tablet and wide touch screens,
/// supporting solid and adaptive glass surfaces.
public struct AcmeNavigationRail<Value: Hashable & Sendable, Header: View, Footer: View>: View {
    private let items: [NavigationRailItem<Value>]
    @Binding private var value: Value
    private let label: String?
    private let surface: Surface
    private let header: Header?
    private let footer: Footer?

    @Environment(\.acmeTheme) private var theme

    public init(
        items: [NavigationRailItem<Value>],
        value: Binding<Value>,
        label: String? = nil,
        surface: Surface = .solid,
        @ViewBuilder header: () -> Header,
        @ViewBuilder footer: () -> Footer
    ) {
        self.items = items
        self._value = value
        self.label = label
        self.surface = surface
        self.header = header()
        self.footer = footer()
    }

    public var body: some View {
        let c = theme.colors

        let destinations = VStack(spacing: theme.space.s1) {
            ForEach(items) { item in
                let isSelected = item.value == value
                let badgeCount = item.badgeCount ?? 0
                let foreground: Color = isSelected
                    ? c.tabBarTextSelected
                    : (surface == .glass ? c.glassForeground : c.tabBarText)

                SwiftUI.Button {
                    withAnimation(theme.fastSpring) {
                        value = item.value
                    }
                } label: {
                    VStack(spacing: theme.space.s1) {
                        Group {
                            if badgeCount > 0 {
                                AcmeCountBadge(count: badgeCount) {
                                    AcmeIcon(
                                        item.icon,
                                        size: .md,
                                        color: foreground,
                                        filled: isSelected
                                    )
                                }
                            } else {
                                AcmeIcon(
                                    item.icon,
                                    size: .md,
                                    color: foreground,
                                    filled: isSelected
                                )
                            }
                        }
                        .padding(.horizontal, theme.space.s3)
                        .padding(.vertical, theme.space.s1)
                        .background {
                            if isSelected {
                                Capsule().fill(c.tabBarSelectedBackground)
                            }
                        }

                        AcmeText.styled(
                            item.label,
                            variant: .footnote,
                            tone: .inherit,
                            color: foreground,
                            alignment: .center,
                            lineLimit: 1
                        )
                    }
                    .frame(maxWidth: .infinity, minHeight: theme.sizes.targetMin)
                    .padding(.vertical, theme.space.s1)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(item.label)
                .accessibilityValue(badgeCount > 0 ? "\(badgeCount)" : "")
                .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
            }
        }

        let railContent = VStack(spacing: theme.space.s2) {
            if let header, !(Header.self == EmptyView.self) {
                header
                    .padding(.bottom, theme.space.s1)
            }

            ViewThatFits(in: .vertical) {
                destinations
                ScrollView(.vertical, showsIndicators: false) {
                    destinations
                }
            }
            .frame(maxHeight: .infinity, alignment: .top)

            if let footer, !(Footer.self == EmptyView.self) {
                footer
                    .padding(.top, theme.space.s1)
            }
        }
        .padding(.vertical, theme.space.s3)
        .padding(.horizontal, theme.space.s1_5)
        .frame(width: theme.sizes.sidebarRail)

        let surfaceView = Group {
            switch surface {
            case .solid:
                railContent
                    .background(c.tabBarBackground)
                    .overlay(alignment: .trailing) {
                        Rectangle()
                            .fill(c.tabBarBorder)
                            .frame(width: theme.border.widthThin)
                    }
            case .glass:
                GlassPanel(cornerRadius: theme.radius.xl) {
                    railContent
                }
            }
        }

        if let label {
            surfaceView
                .accessibilityElement(children: .contain)
                .accessibilityLabel(label)
        } else {
            surfaceView
                .accessibilityElement(children: .contain)
        }
    }
}

public extension AcmeNavigationRail where Header == EmptyView, Footer == EmptyView {
    init(
        items: [NavigationRailItem<Value>],
        value: Binding<Value>,
        label: String? = nil,
        surface: Surface = .solid
    ) {
        self.items = items
        self._value = value
        self.label = label
        self.surface = surface
        self.header = nil
        self.footer = nil
    }
}

public extension AcmeNavigationRail where Footer == EmptyView {
    init(
        items: [NavigationRailItem<Value>],
        value: Binding<Value>,
        label: String? = nil,
        surface: Surface = .solid,
        @ViewBuilder header: () -> Header
    ) {
        self.items = items
        self._value = value
        self.label = label
        self.surface = surface
        self.header = header()
        self.footer = nil
    }
}

public extension AcmeNavigationRail where Header == EmptyView {
    init(
        items: [NavigationRailItem<Value>],
        value: Binding<Value>,
        label: String? = nil,
        surface: Surface = .solid,
        @ViewBuilder footer: () -> Footer
    ) {
        self.items = items
        self._value = value
        self.label = label
        self.surface = surface
        self.header = nil
        self.footer = footer()
    }
}
