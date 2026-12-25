import SwiftUI

public struct TabBarItem<Value: Hashable & Sendable>: Sendable, Identifiable {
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

/// Touch bottom destination bar supporting solid and adaptive glass surfaces.
public struct AcmeTabBar<Value: Hashable & Sendable>: View {
    private let items: [TabBarItem<Value>]
    @Binding private var value: Value
    private let surface: Surface

    @Environment(\.acmeTheme) private var theme

    public init(
        items: [TabBarItem<Value>],
        value: Binding<Value>,
        surface: Surface = .solid
    ) {
        self.items = items
        self._value = value
        self.surface = surface
    }

    public var body: some View {
        let c = theme.colors

        let barContent = HStack(spacing: theme.space.s1) {
            ForEach(items) { item in
                let isSelected = item.value == value
                let foreground: Color = isSelected
                    ? c.tabBarTextSelected
                    : (surface == .glass ? c.glassForeground : c.tabBarText)

                SwiftUI.Button {
                    withAnimation(theme.fastSpring) {
                        value = item.value
                    }
                } label: {
                    VStack(spacing: theme.space.s0_5) {
                        Group {
                            if let count = item.badgeCount, count > 0 {
                                AcmeCountBadge(count: count) {
                                    AcmeIcon(item.icon, size: .md, color: foreground, filled: isSelected)
                                }
                            } else {
                                AcmeIcon(item.icon, size: .md, color: foreground, filled: isSelected)
                            }
                        }
                        AcmeText.styled(
                            item.label,
                            variant: .footnote,
                            tone: .inherit,
                            color: foreground,
                            lineLimit: 1
                        )
                    }
                    .frame(maxWidth: .infinity, minHeight: theme.sizes.bar)
                    .background {
                        if isSelected {
                            Capsule()
                                .fill(c.tabBarSelectedBackground)
                                .padding(.horizontal, theme.space.s1)
                                .padding(.vertical, theme.space.s1)
                        }
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(item.label)
                .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
            }
        }
        .padding(.horizontal, theme.space.s2)

        switch surface {
        case .solid:
            barContent
                .background(c.tabBarBackground)
                .overlay(alignment: .top) {
                    Rectangle()
                        .fill(c.tabBarBorder)
                        .frame(height: theme.border.widthThin)
                }
        case .glass:
            GlassPanel(cornerRadius: theme.radius.xl) {
                barContent
            }
            .padding(.horizontal, theme.space.s3)
        }
    }
}
