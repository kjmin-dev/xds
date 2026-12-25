import SwiftUI

public struct ToggleGroupOption<Value: Hashable & Sendable>: Sendable, Identifiable {
    public let value: Value
    public let label: String
    public let icon: IconName?
    public let iconOnly: Bool
    public let disabled: Bool

    public var id: Value { value }

    public init(
        value: Value,
        label: String,
        icon: IconName? = nil,
        iconOnly: Bool = false,
        disabled: Bool = false
    ) {
        self.value = value
        self.label = label
        self.icon = icon
        self.iconOnly = iconOnly
        self.disabled = disabled
    }
}

/// Group of related toggle buttons supporting single or multiple active choices, optional icons,
/// and per-item disabled states.
public struct AcmeToggleGroup<Value: Hashable & Sendable>: View {
    private let label: String
    private let options: [ToggleGroupOption<Value>]
    @Binding private var values: [Value]
    private let multiple: Bool
    private let size: ControlSize?
    private let disabled: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.isEnabled) private var isEnabled

    public init(
        label: String,
        options: [ToggleGroupOption<Value>],
        values: Binding<[Value]>,
        multiple: Bool = false,
        size: ControlSize? = nil,
        disabled: Bool = false
    ) {
        self.label = label
        self.options = options
        self._values = values
        self.multiple = multiple
        self.size = size
        self.disabled = disabled
    }

    /// Computes the next pressed values list when toggling `target`.
    nonisolated public static func toggled(
        _ target: Value,
        in current: [Value],
        options: [ToggleGroupOption<Value>],
        multiple: Bool
    ) -> [Value] {
        if !multiple {
            return current.contains(target) ? [] : [target]
        }
        var selected = Set(current)
        if selected.contains(target) {
            selected.remove(target)
        } else {
            selected.insert(target)
        }
        var seen = Set<Value>()
        return options.map(\.value).filter {
            selected.contains($0) && seen.insert($0).inserted
        }
    }

    public var body: some View {
        let resolvedSize = size ?? defaults.toggleGroup.size ?? .md
        let groupInactive = disabled || !isEnabled
        let count = options.count

        HStack(spacing: -theme.border.widthThin) {
            ForEach(Array(options.enumerated()), id: \.element.id) { index, option in
                let isSelected = values.contains(option.value)
                let itemInactive = groupInactive || option.disabled
                let isFirst = index == 0
                let isLast = index == count - 1
                let showIconOnly = option.iconOnly && option.icon != nil
                let iconSize: IconSize = resolvedSize == .lg ? .md : .sm
                let textVariant: TextVariant = resolvedSize == .lg ? .bodyStrong : .label
                let foreground: Color = if itemInactive {
                    theme.colors.buttonDisabledText
                } else if isSelected {
                    theme.colors.buttonSelectedText
                } else {
                    theme.colors.buttonSecondaryText
                }

                SwiftUI.Button {
                    guard !itemInactive else { return }
                    values = Self.toggled(
                        option.value,
                        in: values,
                        options: options,
                        multiple: multiple
                    )
                } label: {
                    HStack(spacing: theme.space.s1_5) {
                        if let icon = option.icon {
                            AcmeIcon(
                                icon,
                                size: iconSize,
                                color: foreground,
                                filled: isSelected && !itemInactive
                            )
                        }
                        if !showIconOnly {
                            AcmeText.styled(
                                option.label,
                                variant: textVariant,
                                tone: .inherit,
                                color: foreground,
                                lineLimit: 1
                            )
                        }
                    }
                }
                .buttonStyle(
                    ToggleGroupItemStyle(
                        theme: theme,
                        size: resolvedSize,
                        selected: isSelected,
                        inactive: itemInactive,
                        iconOnly: showIconOnly,
                        isFirst: isFirst,
                        isLast: isLast
                    )
                )
                .disabled(itemInactive)
                .zIndex(isSelected && !itemInactive ? 1 : 0)
                .accessibilityLabel(option.label)
                .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
}

private struct ToggleGroupItemStyle: ButtonStyle {
    let theme: AcmeThemeData
    let size: ControlSize
    let selected: Bool
    let inactive: Bool
    let iconOnly: Bool
    let isFirst: Bool
    let isLast: Bool

    func makeBody(configuration: Configuration) -> some View {
        let c = theme.colors
        let isPressed = configuration.isPressed && !inactive
        let height: CGFloat = switch size {
        case .sm: theme.sizes.controlSm
        case .md: theme.sizes.controlMd
        case .lg: theme.sizes.controlLg
        }
        let horizontalPadding: CGFloat = switch size {
        case .sm: theme.space.s3
        case .md: theme.space.s4
        case .lg: theme.space.s5
        }
        let fill: Color = if inactive {
            c.buttonDisabledBackground
        } else if selected {
            isPressed ? c.buttonSelectedBackgroundPressed : c.buttonSelectedBackground
        } else {
            isPressed ? c.buttonSecondaryBackgroundPressed : c.buttonSecondaryBackground
        }
        let borderColor: Color = if inactive {
            c.buttonSecondaryBorder
        } else if selected {
            c.buttonSelectedBorder
        } else {
            c.buttonSecondaryBorder
        }
        let radius = theme.radius.md
        let shape = UnevenRoundedRectangle(
            topLeadingRadius: isFirst ? radius : 0,
            bottomLeadingRadius: isFirst ? radius : 0,
            bottomTrailingRadius: isLast ? radius : 0,
            topTrailingRadius: isLast ? radius : 0,
            style: .continuous
        )

        configuration.label
            .padding(.horizontal, iconOnly ? 0 : horizontalPadding)
            .frame(
                minWidth: max(height, theme.sizes.targetMin),
                minHeight: height
            )
            .background(shape.fill(fill))
            .overlay(shape.strokeBorder(borderColor, lineWidth: theme.border.widthThin))
            .frame(minWidth: theme.sizes.targetMin, minHeight: theme.sizes.targetMin)
            .contentShape(Rectangle())
    }
}
