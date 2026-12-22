import SwiftUI

public enum MenuTriggerMode: String, Sendable, Hashable {
    case press
    case context
}

public enum MenuAlign: String, Sendable, Hashable {
    case start
    case end
}

public enum MenuItemRole: String, Sendable, Hashable {
    case standard
    case danger
}

public struct MenuItem: Identifiable {
    public let id: String
    public let shortcut: String?
    public let label: String
    public let icon: IconName?
    public let role: MenuItemRole
    public let disabled: Bool
    public let action: () -> Void

    public init(
        id: String? = nil,
        label: String,
        icon: IconName? = nil,
        shortcut: String? = nil,
        role: MenuItemRole = .standard,
        disabled: Bool = false,
        action: @escaping () -> Void
    ) {
        self.id = id ?? label
        self.label = label
        self.shortcut = shortcut
        self.icon = icon
        self.role = role
        self.disabled = disabled
        self.action = action
    }
}

/// Action menu. On touch clients, presents items as full list rows in a bottom sheet titled with `label`.
public struct AcmeMenu<Trigger: View>: View {
    private let label: String
    private let items: [MenuItem]
    private let triggerMode: MenuTriggerMode
    private let align: MenuAlign
    private let trigger: (@escaping () -> Void) -> Trigger

    @State private var isOpen = false
    @State private var held = false
    @Environment(\.acmeTheme) private var theme

    public init(
        label: String,
        items: [MenuItem],
        align: MenuAlign = .start,
        triggerMode: MenuTriggerMode = .press,
        @ViewBuilder trigger: @escaping (@escaping () -> Void) -> Trigger
    ) {
        self.label = label
        self.items = items
        self.triggerMode = triggerMode
        self.align = align
        self.trigger = trigger
    }

    public var body: some View {
        Group {
            if triggerMode == .context {
                trigger { }
                    .contentShape(Rectangle())
                    // A long press recognized beside the trigger's own gesture leaves that one
                    // alive, so lifting the finger would also run the trigger's action. Nothing
                    // but disabling the trigger cancels a press already under way, so it is
                    // disabled from the moment the menu opens until the finger lifts.
                    .disabled(held)
                    .simultaneousGesture(
                        LongPressGesture()
                            .onEnded { _ in
                                held = true
                                isOpen = true
                            }
                            // The drag is only there to end when the finger lifts.
                            .sequenced(before: DragGesture(minimumDistance: 0))
                            .onEnded { _ in held = false }
                    )
                    // A gesture the system cancels never ends, and may not leave the trigger
                    // disabled once its menu has closed.
                    .onChange(of: isOpen) { _, open in
                        if !open { held = false }
                    }
                    .accessibilityAction(named: SwiftUI.Text(label)) { isOpen = true }
            } else {
                trigger { isOpen = true }
            }
        }
            .background(
                AcmeBottomSheet(open: $isOpen, title: label) {
                    AcmeMenuList(items: items) {
                        isOpen = false
                    }
                }
            )
    }
}

/// Reusable menu row list inside a bottom sheet. A list longer than the sheet has room for
/// scrolls under the sheet's title, whose handle still drags the sheet.
public struct AcmeMenuList: View {
    private let items: [MenuItem]
    private let onSelect: () -> Void

    @Environment(\.acmeTheme) private var theme

    public init(items: [MenuItem], onSelect: @escaping () -> Void) {
        self.items = items
        self.onSelect = onSelect
    }

    public var body: some View {
        let c = theme.colors
        ScrollView(.vertical) {
            FittedRows(count: items.count) {
                menuRows(colors: c)
            }
        }
        .scrollBounceBehavior(.basedOnSize)
        .fittedHeight(max: 360)
    }

    @ViewBuilder
    private func menuRows(colors c: ColorTokens) -> some View {
        ForEach(items) { item in
            let isDanger = item.role == .danger
            let textColor: Color = item.disabled
                ? c.menuTextDisabled
                : (isDanger ? c.menuDangerText : c.menuText)
            let iconColor: Color = item.disabled
                ? c.menuTextDisabled
                : (isDanger ? c.menuDangerText : c.menuIcon)

            SwiftUI.Button {
                onSelect()
                item.action()
            } label: {
                HStack(spacing: theme.space.s3) {
                    if let icon = item.icon {
                        AcmeIcon(icon, size: .md, color: iconColor)
                    }
                    AcmeText(item.label, variant: .body, tone: .inherit, color: textColor)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, theme.space.s4)
                .frame(minHeight: theme.sizes.listRow)
                .contentShape(Rectangle())
            }
            .buttonStyle(MenuItemButtonStyle(theme: theme, disabled: item.disabled))
            .disabled(item.disabled)
        }
    }
}

private struct MenuItemButtonStyle: ButtonStyle {
    let theme: AcmeThemeData
    let disabled: Bool

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(
                !disabled && configuration.isPressed
                    ? theme.colors.menuItemBackgroundPressed
                    : .clear
            )
    }
}
