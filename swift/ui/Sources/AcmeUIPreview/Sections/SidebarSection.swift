import AcmeUI
import SwiftUI

/// The places of the sidebars and of the app shell. Icons made of closed shapes, since the current
/// place's icon is filled.
let previewSidebarSections = [
    AcmeSidebarSection(items: [
        AcmeSidebarItem(value: "home", label: "Home", icon: .house),
        AcmeSidebarItem(value: "messages", label: "Messages", icon: .messageSquare, count: 12),
        AcmeSidebarItem(value: "activity", label: "Activity", icon: .bell, count: 3),
    ]),
    AcmeSidebarSection(title: "Library", items: [
        AcmeSidebarItem(value: "saved", label: "Saved", icon: .bookmark, count: 128),
        AcmeSidebarItem(value: "starred", label: "Starred", icon: .star),
        AcmeSidebarItem(value: "liked", label: "Liked", icon: .heart),
    ]),
    AcmeSidebarSection(title: "Workspace", items: [
        AcmeSidebarItem(value: "members", label: "Members", icon: .users),
        AcmeSidebarItem(value: "settings", label: "Settings", icon: .settings),
    ]),
]

public struct SidebarSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var place = "home"

    public init() {}

    private var current: String {
        previewSidebarSections.flatMap(\.items).first { $0.value == place }?.label ?? place
    }

    public var body: some View {
        PreviewSection("Sidebar", description: "The places of an app beside its content, open and collapsed to icons.") {
            VStack(alignment: .leading, spacing: theme.space.s4) {
                framed(collapsed: false)
                framed(collapsed: true)
            }
        }
    }

    /// As high as a window would make it, with a page beside it, as an app has.
    private func framed(collapsed: Bool) -> some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)
        return HStack(spacing: 0) {
            AcmeSidebar(
                sections: previewSidebarSections,
                value: $place,
                label: collapsed ? "Workspace, collapsed" : "Workspace",
                collapsed: collapsed,
                header: {
                    edge("Acme", collapsed: collapsed) {
                        AcmeIcon(.sparkles, size: .sm, color: theme.colors.textOnAccent)
                            .frame(width: theme.space.s8, height: theme.space.s8)
                            .background(
                                theme.colors.accentDefault,
                                in: RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous))
                    }
                },
                footer: {
                    edge("Ada Lovelace", collapsed: collapsed) {
                        AcmeAvatar(name: "Ada Lovelace", size: .sm)
                    }
                }
            )
            AcmeText(current, variant: .heading)
                .padding(theme.space.s4)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
        .frame(height: 600)
        .clipShape(shape)
        .overlay(shape.strokeBorder(theme.colors.borderDefault, lineWidth: theme.border.widthThin))
    }

    /// What a sidebar has at its ends: a picture, and its name where there is room for words.
    private func edge<Picture: View>(
        _ name: String, collapsed: Bool, @ViewBuilder picture: () -> Picture
    ) -> some View {
        HStack(spacing: theme.space.s2) {
            picture()
            if !collapsed { AcmeText(name, variant: .label) }
        }
        .padding(.horizontal, collapsed ? 0 : theme.space.s2)
        .padding(.vertical, theme.space.s1)
        .frame(maxWidth: .infinity, alignment: collapsed ? .center : .leading)
    }
}
