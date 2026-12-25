import SwiftUI

/// Touch navigation top bar supporting solid and adaptive glass surfaces.
public struct AcmeTopBar<Trailing: View>: View {
    private let title: String
    private let onBack: (() -> Void)?
    private let backLabel: String?
    private let surface: Surface
    private let trailing: Trailing?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        title: String,
        onBack: (() -> Void)? = nil,
        backLabel: String? = nil,
        surface: Surface = .solid,
        @ViewBuilder trailing: () -> Trailing
    ) {
        self.title = title
        self.onBack = onBack
        self.backLabel = backLabel
        self.surface = surface
        self.trailing = trailing()
    }

    public var body: some View {
        let c = theme.colors
        let textColor = surface == .glass ? c.glassForeground : c.topBarText

        let barContent = HStack(spacing: theme.space.s2) {
            if let onBack {
                AcmeIconButton(
                    icon: .chevronLeft,
                    label: backLabel ?? labels.back,
                    variant: .ghost,
                    size: .sm,
                    action: onBack
                )
            }
            AcmeText.styled(
                title,
                variant: .heading,
                tone: .inherit,
                color: textColor,
                lineLimit: 1
            )
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityAddTraits(.isHeader)

            if let trailing, !(Trailing.self == EmptyView.self) {
                HStack(spacing: theme.space.s1) {
                    trailing
                }
            }
        }
        .padding(.horizontal, theme.space.s3)
        .frame(minHeight: theme.sizes.bar)

        switch surface {
        case .solid:
            barContent
                .background(c.topBarBackground)
                .overlay(alignment: .bottom) {
                    AcmeDivider()
                }
        case .glass:
            GlassPanel(cornerRadius: theme.radius.xl) {
                barContent
            }
            .padding(.horizontal, theme.space.s3)
        }
    }
}

public extension AcmeTopBar where Trailing == EmptyView {
    init(
        title: String,
        onBack: (() -> Void)? = nil,
        backLabel: String? = nil,
        surface: Surface = .solid
    ) {
        self.title = title
        self.onBack = onBack
        self.backLabel = backLabel
        self.surface = surface
        self.trailing = nil
    }
}
