import SwiftUI

/// Structured list item row with leading slot, title, optional description, trailing slot, and chevron.
public struct AcmeListRow<Leading: View, Trailing: View>: View {
    private let title: String
    private let description: String?
    private let chevron: Bool
    private let disabled: Bool
    private let selected: Bool
    private let compact: Bool
    private let onPress: (() -> Void)?
    private let leading: Leading?
    private let trailing: Trailing?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled

    public init(
        title: String,
        description: String? = nil,
        chevron: Bool = false,
        disabled: Bool = false,
        selected: Bool = false,
        compact: Bool = false,
        onPress: (() -> Void)? = nil,
        @ViewBuilder leading: () -> Leading,
        @ViewBuilder trailing: () -> Trailing
    ) {
        self.title = title
        self.description = description
        self.chevron = chevron
        self.disabled = disabled
        self.selected = selected
        self.compact = compact
        self.onPress = onPress
        self.leading = leading()
        self.trailing = trailing()
    }

    public var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let minHeight = compact ? theme.sizes.listRowCompact : theme.sizes.listRow

        let row = HStack(spacing: theme.space.s3) {
            if let leading, !(Leading.self == EmptyView.self) {
                leading
            }
            VStack(alignment: .leading, spacing: theme.space.s0_5) {
                AcmeText.styled(
                    title,
                    variant: .body,
                    tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
                if let description {
                    AcmeText.styled(
                        description,
                        variant: .footnote,
                        tone: .inherit,
                        color: inactive ? c.textDisabled : c.textSecondary
                    )
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            if let trailing, !(Trailing.self == EmptyView.self) {
                trailing
            }
            if chevron {
                AcmeIcon(
                    .chevronRight,
                    size: .sm,
                    color: inactive ? c.textDisabled : c.textTertiary,
                    directional: true
                )
            }
        }
        .padding(.horizontal, theme.space.s4)
        .padding(.vertical, compact ? theme.space.s2 : theme.space.s3)
        .frame(minHeight: minHeight)
        .contentShape(Rectangle())

        if let onPress {
            SwiftUI.Button(action: onPress) {
                row
            }
            .buttonStyle(ListRowButtonStyle(theme: theme, selected: selected, inactive: inactive))
            .disabled(inactive)
            .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
        } else {
            row
                .background(selected ? c.listRowBackgroundSelected : .clear)
        }
    }
}

private struct ListRowButtonStyle: ButtonStyle {
    let theme: AcmeThemeData
    let selected: Bool
    let inactive: Bool

    func makeBody(configuration: Configuration) -> some View {
        let c = theme.colors
        let bg: Color = inactive
            ? .clear
            : configuration.isPressed
                ? c.listRowBackgroundPressed
                : (selected ? c.listRowBackgroundSelected : .clear)
        configuration.label.background(bg)
    }
}

public extension AcmeListRow where Leading == EmptyView, Trailing == EmptyView {
    init(
        title: String,
        description: String? = nil,
        chevron: Bool = false,
        disabled: Bool = false,
        selected: Bool = false,
        compact: Bool = false,
        onPress: (() -> Void)? = nil
    ) {
        self.title = title
        self.description = description
        self.chevron = chevron
        self.disabled = disabled
        self.selected = selected
        self.compact = compact
        self.onPress = onPress
        self.leading = nil
        self.trailing = nil
    }
}

public extension AcmeListRow where Leading == EmptyView {
    init(
        title: String,
        description: String? = nil,
        chevron: Bool = false,
        disabled: Bool = false,
        selected: Bool = false,
        compact: Bool = false,
        onPress: (() -> Void)? = nil,
        @ViewBuilder trailing: () -> Trailing
    ) {
        self.title = title
        self.description = description
        self.chevron = chevron
        self.disabled = disabled
        self.selected = selected
        self.compact = compact
        self.onPress = onPress
        self.leading = nil
        self.trailing = trailing()
    }
}
