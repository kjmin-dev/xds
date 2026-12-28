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
    /// The current choice among its neighbours, marked with a check at the end of its row.
    public let selected: Bool
    public let action: () -> Void

    public init(
        id: String? = nil,
        label: String,
        icon: IconName? = nil,
        shortcut: String? = nil,
        role: MenuItemRole = .standard,
        disabled: Bool = false,
        selected: Bool = false,
        action: @escaping () -> Void
    ) {
        self.id = id ?? label
        self.label = label
        self.shortcut = shortcut
        self.icon = icon
        self.role = role
        self.disabled = disabled
        self.selected = selected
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
                    .longPressOpens($isOpen)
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

    public init(items: [MenuItem], onSelect: @escaping () -> Void) {
        self.items = items
        self.onSelect = onSelect
    }

    public var body: some View {
        ScrollView(.vertical) {
            FittedRows(count: items.count) {
                ForEach(items) { item in
                    MenuRow(item: item, onSelect: onSelect)
                }
            }
        }
        .scrollBounceBehavior(.basedOnSize)
        .fittedHeight(max: 360)
    }
}

/// One item of an `AcmeMenuList`, as wide as the sheet.
struct MenuRow: View {
    let item: MenuItem
    let onSelect: () -> Void

    @Environment(\.acmeTheme) private var theme

    var body: some View {
        let c = theme.colors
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
                AcmeText.styled(item.label, variant: .body, tone: .inherit, color: textColor)
                Spacer(minLength: 0)
                if item.selected {
                    AcmeIcon(.check, size: .md, color: iconColor)
                }
            }
            .padding(.horizontal, theme.space.s4)
            .frame(minHeight: theme.sizes.listRow)
            .contentShape(Rectangle())
        }
        .buttonStyle(MenuItemButtonStyle(theme: theme, disabled: item.disabled))
        .disabled(item.disabled)
        .accessibilityAddTraits(item.selected ? .isSelected : [])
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
