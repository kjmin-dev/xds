import SwiftUI

/// One place of an ``AcmeSidebar``.
public struct AcmeSidebarItem<Value: Hashable & Sendable>: Sendable, Identifiable {
    public let value: Value
    public let label: String
    /// One made of closed shapes: it is drawn filled for the current place.
    public let icon: IconName
    /// How many things the place holds, at the end of its row. Zero or less shows none.
    public let count: Int

    public var id: Value { value }

    public init(value: Value, label: String, icon: IconName, count: Int = 0) {
        self.value = value
        self.label = label
        self.icon = icon
        self.count = count
    }
}

/// A group of places of an ``AcmeSidebar``.
public struct AcmeSidebarSection<Value: Hashable & Sendable>: Sendable {
    /// Shown above the places; a hairline takes its place while the sidebar is collapsed.
    public let title: String?
    public let items: [AcmeSidebarItem<Value>]

    public init(title: String? = nil, items: [AcmeSidebarItem<Value>]) {
        self.title = title
        self.items = items
    }
}

extension EnvironmentValues {
    /// Set in the drawer of an app shell, which gives what is in it a width and a surface.
    @Entry var acmeInShellDrawer: Bool = false
}

/// The top-level places of an app beside its content, where an iPad or an unfolded screen has the
/// room. The current one is tinted, its title heavier and its icon filled, so the place does not
/// depend on the tint alone. The places scroll when there are more than fit; the header and the
/// footer stay.
///
/// Give it to the `sidebar` of an ``AcmeAppShell``, which draws it beside the content of an
/// expanded shell and in the drawer of a compact one, or give it a height of its own. `collapsed`
/// shows icons alone, as narrow as a rail, which the header and the footer have to fit then.
public struct AcmeSidebar<Value: Hashable & Sendable, Header: View, Footer: View>: View {
    private let sections: [AcmeSidebarSection<Value>]
    @Binding private var value: Value
    private let label: String
    private let collapsed: Bool
    private let header: Header?
    private let footer: Footer?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeInShellDrawer) private var inDrawer

    public init(
        sections: [AcmeSidebarSection<Value>],
        value: Binding<Value>,
        label: String,
        collapsed: Bool = false,
        @ViewBuilder header: () -> Header,
        @ViewBuilder footer: () -> Footer
    ) {
        self.sections = sections
        self._value = value
        self.label = label
        self.collapsed = collapsed
        self.header = header()
        self.footer = footer()
    }

    public var body: some View {
        let c = theme.colors
        let width: CGFloat? = collapsed ? theme.sizes.sidebarRail : inDrawer ? nil : theme.sizes.sidebar

        VStack(alignment: .leading, spacing: theme.space.s2) {
            if let header, !(Header.self == EmptyView.self) {
                header
            }
            // Nothing bounces, and nothing is in a scroll view, while the places fit.
            ViewThatFits(in: .vertical) {
                places
                ScrollView(.vertical) { places }
            }
            .frame(maxHeight: .infinity, alignment: .top)
            if let footer, !(Footer.self == EmptyView.self) {
                footer
            }
        }
        .padding(theme.space.s2)
        .frame(width: width)
        .background(inDrawer ? .clear : c.sidebarBackground)
        .overlay(alignment: .trailing) {
            if !inDrawer {
                Rectangle()
                    .fill(c.sidebarBorder)
                    .frame(width: theme.border.widthThin)
                    .ignoresSafeArea(edges: .vertical)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private var places: some View {
        VStack(alignment: .leading, spacing: 0) {
            // A section has nothing but its position to tell it apart: titles are optional.
            ForEach(Array(sections.enumerated()), id: \.offset) { index, section in
                heading(section.title, first: index == 0)
                ForEach(section.items) { item in
                    SidebarPlace(item: item, selected: item.value == value, collapsed: collapsed) {
                        value = item.value
                    }
                }
            }
        }
    }

    /// What stands above a section: its title, or in the rail a line between two of them.
    @ViewBuilder
    private func heading(_ title: String?, first: Bool) -> some View {
        if collapsed {
            if !first {
                Rectangle()
                    .fill(theme.colors.sidebarBorder)
                    .frame(height: theme.border.widthThin)
                    .padding(theme.space.s2)
                    .accessibilityHidden(true)
            }
        } else if let title {
            AcmeText.styled(
                title, variant: .footnote, tone: .inherit, color: theme.colors.sidebarSectionTitle
            )
            .accessibilityAddTraits(.isHeader)
            .padding(.horizontal, theme.space.s2)
            .padding(.top, first ? 0 : theme.space.s4)
            .padding(.bottom, theme.space.s1)
        } else if !first {
            Color.clear.frame(height: theme.space.s4)
        }
    }
}

private struct SidebarPlace<Value: Hashable & Sendable>: View {
    let item: AcmeSidebarItem<Value>
    let selected: Bool
    let collapsed: Bool
    let onPress: () -> Void

    @Environment(\.acmeTheme) private var theme

    /// The rail has no room for the count, and says no more than it shows. It is how many things a
    /// place holds, not how many are waiting, so it is a number and no red badge.
    private var count: String? {
        guard !collapsed, item.count > 0 else { return nil }
        return item.count > 99 ? "99+" : "\(item.count)"
    }

    var body: some View {
        let c = theme.colors

        SwiftUI.Button(action: onPress) {
            HStack(spacing: theme.space.s3) {
                AcmeIcon(
                    item.icon,
                    size: .md,
                    color: selected ? c.textPrimary : c.textSecondary,
                    filled: selected
                )
                if !collapsed {
                    AcmeText.styled(
                        item.label,
                        variant: selected ? .bodyStrong : .body,
                        tone: .inherit,
                        color: c.textPrimary
                    )
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                if let count {
                    AcmeText.styled(count, variant: .detail, tone: .inherit, color: c.textSecondary)
                        .monospacedDigit()
                }
            }
            .padding(.horizontal, collapsed ? 0 : theme.space.s4)
            .padding(.vertical, theme.space.s1)
            .frame(maxWidth: .infinity, minHeight: theme.sizes.targetMin)
            .contentShape(Rectangle())
        }
        .buttonStyle(SidebarPlaceStyle(theme: theme, selected: selected))
        .accessibilityLabel(item.label)
        .accessibilityValue(count ?? "")
        .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
    }
}

private struct SidebarPlaceStyle: ButtonStyle {
    let theme: AcmeThemeData
    let selected: Bool

    func makeBody(configuration: Configuration) -> some View {
        let c = theme.colors
        let pressed = configuration.isPressed
        let fill: Color = selected
            ? (pressed ? c.listRowBackgroundSelectedHover : c.listRowBackgroundSelected)
            : (pressed ? c.listRowBackgroundPressed : .clear)
        configuration.label
            .background(fill, in: RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous))
    }
}

public extension AcmeSidebar where Header == EmptyView, Footer == EmptyView {
    init(
        sections: [AcmeSidebarSection<Value>],
        value: Binding<Value>,
        label: String,
        collapsed: Bool = false
    ) {
        self.init(
            sections: sections, value: value, label: label, collapsed: collapsed,
            header: { EmptyView() }, footer: { EmptyView() })
    }
}

public extension AcmeSidebar where Footer == EmptyView {
    init(
        sections: [AcmeSidebarSection<Value>],
        value: Binding<Value>,
        label: String,
        collapsed: Bool = false,
        @ViewBuilder header: () -> Header
    ) {
        self.init(
            sections: sections, value: value, label: label, collapsed: collapsed,
            header: header, footer: { EmptyView() })
    }
}

public extension AcmeSidebar where Header == EmptyView {
    init(
        sections: [AcmeSidebarSection<Value>],
        value: Binding<Value>,
        label: String,
        collapsed: Bool = false,
        @ViewBuilder footer: () -> Footer
    ) {
        self.init(
            sections: sections, value: value, label: label, collapsed: collapsed,
            header: { EmptyView() }, footer: footer)
    }
}
