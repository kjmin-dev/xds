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
    /// More items under this one's name, which the sheet shows in place of the others.
    public let items: [MenuItem]?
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
        self.items = nil
        self.action = action
    }

    /// An item that shows more items in place of doing something. Any of them may do so again.
    public init(
        id: String? = nil,
        label: String,
        icon: IconName? = nil,
        disabled: Bool = false,
        items: [MenuItem]
    ) {
        self.id = id ?? label
        self.label = label
        self.shortcut = nil
        self.icon = icon
        self.role = .standard
        self.disabled = disabled
        self.selected = false
        self.items = items
        self.action = {}
    }
}

/// Action menu. On touch clients, presents items as full list rows in a bottom sheet titled with
/// `label`. The sheet shows the items of an item in place of its own, with a way back.
public struct AcmeMenu<Trigger: View>: View {
    private let label: String
    private let items: [MenuItem]
    private let triggerMode: MenuTriggerMode
    private let align: MenuAlign
    private let trigger: (@escaping () -> Void) -> Trigger

    @State private var isOpen = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.acmeLabels) private var labels
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.layoutDirection) private var layoutDirection
    @Environment(\.acmeGlassBlurOverride) private var glassBlurOverride
    @Environment(\.acmeGlassSheetCoordinator) private var sheetCoordinator
    @Environment(\.acmeInlineOverlays) private var inlineOverlays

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
                Color.clear
                    .frame(width: 0, height: 0)
                    // The sheet is another view each time, so it opens on its first items.
                    .acmeOverlayPresentation(
                        isPresented: isOpen,
                        inline: inlineOverlays,
                        theme: theme,
                        defaults: defaults,
                        labels: labels,
                        colorScheme: colorScheme,
                        layoutDirection: layoutDirection,
                        glassBlurOverride: glassBlurOverride,
                        sheetCoordinator: sheetCoordinator
                    ) {
                        AcmeMenuSheet(label: label, items: items) { isOpen = false }
                    }
            )
    }
}

/// The sheet of an `AcmeMenu`. It shows the items of an item in place of the others, under that
/// one's label, with a way back over them. The escape gesture goes back as well, and closes the
/// sheet from its first items.
public struct AcmeMenuSheet: View {
    private let label: String
    private let items: [MenuItem]
    private let path: [String]
    private let onClose: () -> Void

    /// - Parameter path: The `id`s of the items it starts in, for a picture of it.
    public init(
        label: String, items: [MenuItem], path: [String] = [], onClose: @escaping () -> Void
    ) {
        self.label = label
        self.items = items
        self.path = path
        self.onClose = onClose
    }

    public var body: some View {
        MenuLevels(label: label, items: items, path: path, onClose: onClose) { items, left, open in
            MenuSheetList(items: items, left: left, onOpen: open, onSelect: onClose)
        }
    }
}

/// The sheet of an `AcmeMenuSheet` around `rows`, which draws the items that it shows, is told the
/// one that the last step back came from, and goes into the items of one.
struct MenuLevels<Rows: View>: View {
    let label: String
    let items: [MenuItem]
    let onClose: () -> Void
    let rows: ([MenuItem], String?, @escaping (MenuItem) -> Void) -> Rows

    /// The items it has gone into, by `id`, each among those of the one before.
    @State private var path: [String]
    @State private var left: String?
    @State private var focus = ModalFocus()
    @Environment(\.acmeTheme) private var theme

    init(
        label: String,
        items: [MenuItem],
        path: [String] = [],
        onClose: @escaping () -> Void,
        @ViewBuilder rows: @escaping ([MenuItem], String?, @escaping (MenuItem) -> Void) -> Rows
    ) {
        self.label = label
        self.items = items
        self.onClose = onClose
        self.rows = rows
        _path = State(initialValue: path)
    }

    /// What it shows, as far along the path as the items still go: the app may take one away while
    /// its own are shown.
    private var level: (label: String, items: [MenuItem], path: [String]) {
        var level = (label: label, items: items, path: [String]())
        for id in path {
            guard let item = level.items.first(where: { $0.id == id }), let items = item.items else { break }
            level = (item.label, items, level.path + [id])
        }
        return level
    }

    var body: some View {
        let level = self.level
        let isNested = !level.path.isEmpty
        AcmeBottomSheetOverlay(
            title: level.label,
            onBack: isNested ? { back() } : nil,
            onDismiss: onClose
        ) {
            if isNested {
                MenuBackRow { back() }
                AcmeDivider()
                    .padding(.horizontal, theme.space.s4)
                    .padding(.vertical, theme.space.s1)
            }
            rows(level.items, left, open)
                // Another list, which starts at its own top.
                .id(level.path)
        }
    }

    private func open(_ item: MenuItem) {
        left = nil
        path = level.path + [item.id]
        // To the title, which comes first, once it is there.
        DispatchQueue.main.async { focus.enters() }
    }

    private func back() {
        let from = level.path
        left = from.last
        path = from.dropLast()
    }
}

/// The items of an `AcmeMenuSheet`, with `left` in sight and under the focus of a screen reader.
private struct MenuSheetList: View {
    let items: [MenuItem]
    let left: String?
    let onOpen: (MenuItem) -> Void
    let onSelect: () -> Void
    @AccessibilityFocusState private var focused: String?

    var body: some View {
        ScrollViewReader { list in
            AcmeMenuList(items: items, focused: $focused, onOpen: onOpen, onSelect: onSelect)
                .onAppear {
                    guard let left else { return }
                    list.scrollTo(left, anchor: .center)
                    // Once the row is there for it.
                    DispatchQueue.main.async { focused = left }
                }
        }
    }
}

/// The way back from the items of an item, over them.
private struct MenuBackRow: View {
    let action: () -> Void
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    var body: some View {
        SwiftUI.Button(action: action) {
            HStack(spacing: theme.space.s3) {
                AcmeIcon(.chevronLeft, size: .md, color: theme.colors.menuIcon, directional: true)
                AcmeText.styled(
                    labels.back, variant: .body, tone: .inherit, color: theme.colors.menuText)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, theme.space.s4)
            .frame(minHeight: theme.sizes.listRow)
            .contentShape(Rectangle())
        }
        .buttonStyle(MenuItemButtonStyle(theme: theme, disabled: false))
        .keyboardShortcut(.cancelAction)
    }
}

/// Reusable menu row list inside a bottom sheet. A list longer than the sheet has room for
/// scrolls under the sheet's title, whose handle still drags the sheet.
public struct AcmeMenuList: View {
    private let items: [MenuItem]
    private let focused: AccessibilityFocusState<String?>.Binding?
    private let onOpen: (MenuItem) -> Void
    private let onSelect: () -> Void

    /// - Parameter onOpen: Called with an item that has items of its own. Show those in place of
    ///   this list, as an `AcmeMenuSheet` does.
    public init(
        items: [MenuItem],
        focused: AccessibilityFocusState<String?>.Binding? = nil,
        onOpen: @escaping (MenuItem) -> Void = { _ in },
        onSelect: @escaping () -> Void
    ) {
        self.items = items
        self.focused = focused
        self.onOpen = onOpen
        self.onSelect = onSelect
    }

    public var body: some View {
        ScrollView(.vertical) {
            FittedRows(count: items.count) {
                ForEach(items) { item in
                    let row = MenuRow(item: item, onOpen: onOpen, onSelect: onSelect)
                    if let focused {
                        row.accessibilityFocused(focused, equals: item.id)
                    } else {
                        row
                    }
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
    var onOpen: (MenuItem) -> Void = { _ in }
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
            if item.items == nil {
                onSelect()
                item.action()
            } else {
                onOpen(item)
            }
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
                if item.items != nil {
                    AcmeIcon(.chevronRight, size: .sm, color: iconColor, directional: true)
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
