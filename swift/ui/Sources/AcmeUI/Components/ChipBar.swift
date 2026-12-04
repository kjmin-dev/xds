import SwiftUI

/// Horizontally scrolling group of chips with an accessible container label.
public struct AcmeChipBar<Content: View>: View {
    private let label: String?
    private let content: Content

    @Environment(\.acmeTheme) private var theme

    public init(label: String? = nil, @ViewBuilder content: () -> Content) {
        self.label = label
        self.content = content()
    }

    public var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: theme.space.s2) {
                content
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label ?? "")
    }
}
