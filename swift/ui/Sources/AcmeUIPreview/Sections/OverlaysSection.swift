import AcmeUI
import SwiftUI

public struct OverlaysSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var sheetOpen = false
    @State private var dialogOpen = false
    @State private var popoverOpen = false

    public init() {}

    /// What the menu holds, and its picture.
    static var menuItems: [MenuItem] {
        [
            MenuItem(label: "Edit", icon: .pencil) {},
            MenuItem(label: "Duplicate", icon: .copy) {},
            MenuItem(label: "Archive", icon: .folder, disabled: true) {},
            MenuItem(
                label: "Share",
                icon: .share2,
                items: [
                    MenuItem(label: "Copy the link") {},
                    MenuItem(
                        label: "Send to",
                        items: [MenuItem(label: "The team") {}, MenuItem(label: "Everyone") {}]
                    ),
                ]
            ),
            MenuItem(label: "Delete", icon: .trash, role: .danger) {},
        ]
    }

    public var body: some View {
        PreviewSection("Overlays", description: "Bottom sheet, dialog, menu, and popover.") {
            AcmeMenu(
                label: "File actions",
                items: [MenuItem(label: "Rename", shortcut: "F2", action: {})],
                triggerMode: .context
            ) { open in
                AcmeButton("Hold for actions", variant: .secondary, size: .sm, action: open)
            }
            HStack(spacing: theme.space.s2) {
                AcmeButton("Sheet", variant: .secondary, size: .sm) { sheetOpen = true }
                AcmeButton("Dialog", variant: .secondary, size: .sm) { dialogOpen = true }
                AcmeMenu(label: "Actions", items: Self.menuItems) { open in
                    AcmeButton("Menu", variant: .secondary, size: .sm, action: open)
                }
                AcmePopover(
                    open: $popoverOpen,
                    title: "Details",
                    trigger: { toggle in
                        AcmeButton("Popover", variant: .secondary, size: .sm, action: toggle)
                    }
                ) {
                    AcmeText("Contextual popover content presented in a touch sheet.", variant: .body, tone: .secondary)
                }
            }
            .background(
                AcmeBottomSheet(open: $sheetOpen, title: "Share workspace") {
                    VStack(spacing: theme.space.s3) {
                        AcmeText("Invite teammates to inspect tokens and components.", variant: .body, tone: .secondary)
                        AcmeButton("Copy invite link", variant: .primary, fullWidth: true) {
                            sheetOpen = false
                        }
                    }
                    .padding(.horizontal, theme.space.s4)
                }
            )
            .background(
                AcmeDialog(
                    open: $dialogOpen,
                    title: "Archive project?",
                    description: "Archived projects stay read-only until restored."
                ) {
                    AcmeButton("Cancel", variant: .ghost, size: .sm) { dialogOpen = false }
                    AcmeButton("Archive", variant: .danger, size: .sm) { dialogOpen = false }
                }
            )
        }
    }
}
