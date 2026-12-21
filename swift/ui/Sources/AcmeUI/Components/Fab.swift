import SwiftUI

public enum AcmeFabSize: String, Sendable, Hashable, CaseIterable {
    case md
    case lg
}

public enum AcmeFabTone: String, Sendable, Hashable, CaseIterable {
    case accent
    case neutral
}

public struct AcmeFabAction: Sendable, Hashable, Identifiable {
    public let id: String
    public let label: String
    public let icon: IconName?

    public init(id: String, label: String, icon: IconName? = nil) {
        self.id = id
        self.label = label
        self.icon = icon
    }
}

/// Floating action button with optional speed-dial secondary actions.
public struct AcmeFab: View {
    private let icon: IconName
    private let label: String
    private let size: AcmeFabSize?
    private let tone: AcmeFabTone?
    private let actions: [AcmeFabAction]
    private let open: Bool?
    private let onPress: (() -> Void)?
    private let onOpenChange: ((Bool) -> Void)?
    private let onAction: ((String) -> Void)?

    @State private var uncontrolledOpen = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        icon: IconName,
        label: String,
        size: AcmeFabSize? = nil,
        tone: AcmeFabTone? = nil,
        actions: [AcmeFabAction] = [],
        open: Bool? = nil,
        onPress: (() -> Void)? = nil,
        onOpenChange: ((Bool) -> Void)? = nil,
        onAction: ((String) -> Void)? = nil
    ) {
        self.icon = icon
        self.label = label
        self.size = size
        self.tone = tone
        self.actions = actions
        self.open = open
        self.onPress = onPress
        self.onOpenChange = onOpenChange
        self.onAction = onAction
    }

    private var resolvedSize: AcmeFabSize {
        size ?? defaults.fab.size ?? .md
    }

    private var resolvedTone: AcmeFabTone {
        tone ?? defaults.fab.tone ?? .accent
    }

    private var isOpen: Bool {
        open ?? uncontrolledOpen
    }

    private var dimension: CGFloat {
        switch resolvedSize {
        case .md: theme.sizes.controlLg + theme.space.s2
        case .lg: theme.sizes.controlLg + theme.space.s4
        }
    }

    private func setOpen(_ next: Bool) {
        if open == nil {
            uncontrolledOpen = next
        }
        onOpenChange?(next)
    }

    public var body: some View {
        let c = theme.colors
        let bg = resolvedTone == .accent ? c.fabBackground : c.fabNeutralBackground
        let fg = resolvedTone == .accent ? c.fabText : c.fabNeutralText

        VStack(alignment: .trailing, spacing: theme.space.s2) {
            if !actions.isEmpty && isOpen {
                ForEach(actions) { item in
                    SwiftUI.Button {
                        AcmeHaptics.selection()
                        setOpen(false)
                        onAction?(item.id)
                    } label: {
                        HStack(spacing: theme.space.s2) {
                            AcmeText(item.label, variant: .label, tone: .primary)
                            if let itemIcon = item.icon {
                                AcmeIcon(itemIcon, size: .sm, color: c.textPrimary)
                            }
                        }
                        .padding(.horizontal, theme.space.s3)
                        .padding(.vertical, theme.space.s2)
                        .background(c.backgroundSurface)
                        .clipShape(Capsule())
                        .overlay(
                            Capsule().strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin)
                        )
                        .acmeShadow(theme.shadow.raised)
                    }
                    .buttonStyle(.plain)
                }
            }

            SwiftUI.Button {
                AcmeHaptics.impactLight()
                if actions.isEmpty {
                    onPress?()
                } else {
                    withAnimation(theme.fastSpring) {
                        setOpen(!isOpen)
                    }
                }
            } label: {
                AcmeIcon(
                    (!actions.isEmpty && isOpen) ? .x : icon,
                    size: resolvedSize == .lg ? .lg : .md,
                    color: fg
                )
                .frame(width: dimension, height: dimension)
                .background(bg)
                .clipShape(Circle())
                .acmeShadow(theme.shadow.overlay)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(label)
            .accessibilityAddTraits(.isButton)
        }
    }
}
