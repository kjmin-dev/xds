import SwiftUI

/// Numeric notification count pill, standalone or anchored to the top-trailing corner of a child.
public struct AcmeCountBadge<Content: View>: View {
    private let count: Int
    private let max: Int
    private let label: String?
    private let content: Content?

    @Environment(\.acmeTheme) private var theme

    public init(
        count: Int,
        max: Int = 99,
        label: String? = nil,
        @ViewBuilder content: () -> Content
    ) {
        self.count = count
        self.max = max
        self.label = label
        self.content = content()
    }

    private var formattedCount: String {
        count > max ? "\(max)+" : "\(count)"
    }

    private var pill: some View {
        let c = theme.colors
        let side = theme.sizes.countBadge
        return AcmeText.styled(
            formattedCount,
            variant: .footnote,
            tone: .inherit,
            color: c.badgeCountText,
            lineLimit: 1
        )
        .padding(.horizontal, theme.space.s1_5)
        .frame(minWidth: side, minHeight: side)
        .background(Capsule().fill(c.badgeCountBackground))
    }

    public var body: some View {
        if let content {
            content
                .overlay(alignment: .topTrailing) {
                    if count > 0 {
                        pill
                            .offset(x: theme.space.s1_5, y: -theme.space.s1_5)
                            .accessibilityHidden(true)
                    }
                }
                .accessibilityValue(count > 0 ? (label ?? formattedCount) : "")
        } else if count > 0 {
            pill
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(label ?? formattedCount)
        }
    }
}

public extension AcmeCountBadge where Content == EmptyView {
    init(count: Int, max: Int = 99, label: String? = nil) {
        self.count = count
        self.max = max
        self.label = label
        self.content = nil
    }
}
