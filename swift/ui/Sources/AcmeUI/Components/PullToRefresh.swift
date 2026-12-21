import SwiftUI

/// Touch-native pull-to-refresh container wrapping scrollable content with a themed refresh header.
public struct AcmePullToRefresh<Content: View>: View {
    private let refreshing: Bool
    private let label: String?
    private let onRefresh: () -> Void
    private let content: () -> Content

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        refreshing: Bool,
        label: String? = nil,
        onRefresh: @escaping () -> Void,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.refreshing = refreshing
        self.label = label
        self.onRefresh = onRefresh
        self.content = content
    }

    public var body: some View {
        let resolvedLabel = label ?? labels.refresh

        VStack(alignment: .leading, spacing: theme.space.s2) {
            if refreshing {
                HStack(spacing: theme.space.s2) {
                    AcmeSpinner(size: .sm, label: resolvedLabel)
                    AcmeText(resolvedLabel, variant: .detail, tone: .secondary)
                }
                .frame(maxWidth: .infinity, alignment: .center)
                .padding(.vertical, theme.space.s2)
            }

            content()
                .refreshable {
                    AcmeHaptics.notificationSuccess()
                    onRefresh()
                }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(resolvedLabel)
    }
}
