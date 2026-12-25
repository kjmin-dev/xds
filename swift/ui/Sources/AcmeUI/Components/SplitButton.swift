import SwiftUI

public enum SplitButtonVariant: String, Sendable, Hashable, CaseIterable {
    case primary
    case secondary
}

public typealias SplitButtonSize = ControlSize

public struct SplitButtonItem: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let label: String
    public let disabled: Bool
    public let danger: Bool

    public init(id: String, label: String, disabled: Bool = false, danger: Bool = false) {
        self.id = id
        self.label = label
        self.disabled = disabled
        self.danger = danger
    }
}

/// Pairs a primary action button with an attached dropdown menu of secondary actions.
public struct AcmeSplitButton: View {
    private let label: String
    private let items: [SplitButtonItem]
    private let variant: SplitButtonVariant?
    private let size: SplitButtonSize?
    private let disabled: Bool
    private let menuLabel: String?
    private let onPress: (() -> Void)?
    private let onSelect: ((String) -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.acmeLabels) private var labels
    @Environment(\.isEnabled) private var isEnabled

    public init(
        label: String,
        items: [SplitButtonItem],
        variant: SplitButtonVariant? = nil,
        size: SplitButtonSize? = nil,
        disabled: Bool = false,
        menuLabel: String? = nil,
        onPress: (() -> Void)? = nil,
        onSelect: ((String) -> Void)? = nil
    ) {
        self.label = label
        self.items = items
        self.variant = variant
        self.size = size
        self.disabled = disabled
        self.menuLabel = menuLabel
        self.onPress = onPress
        self.onSelect = onSelect
    }

    private var resolvedVariant: SplitButtonVariant {
        variant ?? defaults.splitButton.variant ?? .secondary
    }

    private var resolvedSize: ControlSize {
        size ?? defaults.splitButton.size ?? .md
    }

    private var inactive: Bool {
        disabled || !isEnabled
    }

    private var controlHeight: CGFloat {
        switch resolvedSize {
        case .sm: return theme.sizes.controlSm
        case .md: return theme.sizes.controlMd
        case .lg: return theme.sizes.controlLg
        }
    }

    private var horizontalPadding: CGFloat {
        switch resolvedSize {
        case .sm: return theme.space.s3
        case .md: return theme.space.s4
        case .lg: return theme.space.s5
        }
    }

    public var body: some View {
        let c = theme.colors
        let triggerLabel = menuLabel ?? labels.moreActions
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        let bgColor: Color = if inactive {
            c.backgroundDisabled
        } else if resolvedVariant == .primary {
            c.buttonPrimaryBackground
        } else {
            c.buttonSecondaryBackground
        }

        let fgColor: Color = if inactive {
            c.textDisabled
        } else if resolvedVariant == .primary {
            c.buttonPrimaryText
        } else {
            c.buttonSecondaryText
        }

        let dividerColor: Color = if inactive {
            c.borderDefault
        } else if resolvedVariant == .primary {
            c.buttonPrimaryText.opacity(0.25)
        } else {
            c.buttonSecondaryBorder
        }

        let menuItems = items.map { item in
            MenuItem(
                id: item.id,
                label: item.label,
                role: item.danger ? .danger : .standard,
                disabled: inactive || item.disabled
            ) {
                onSelect?(item.id)
            }
        }

        HStack(spacing: 0) {
            SwiftUI.Button {
                onPress?()
            } label: {
                AcmeText.styled(label, variant: .label, tone: .inherit, color: fgColor)
                    .padding(.horizontal, horizontalPadding)
                    .frame(minHeight: controlHeight)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .disabled(inactive)

            Rectangle()
                .fill(dividerColor)
                .frame(width: theme.border.widthThin, height: controlHeight)

            AcmeMenu(label: triggerLabel, items: menuItems) { open in
                SwiftUI.Button {
                    open()
                } label: {
                    AcmeIcon(.chevronDown, size: .sm, color: fgColor)
                        .frame(width: controlHeight, height: controlHeight)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .disabled(inactive)
                .accessibilityLabel(triggerLabel)
            }
        }
        .background(shape.fill(bgColor))
        .clipShape(shape)
        .overlay {
            if resolvedVariant == .secondary || inactive {
                shape.strokeBorder(
                    inactive ? c.borderDefault : c.buttonSecondaryBorder,
                    lineWidth: theme.border.widthThin
                )
            }
        }
        .frame(minHeight: theme.sizes.targetMin)
        .accessibilityElement(children: .contain)
    }
}
