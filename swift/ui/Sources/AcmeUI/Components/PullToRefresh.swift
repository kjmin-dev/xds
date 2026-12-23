import SwiftUI
import UIKit

/// Touch-native container that scrolls its content and refreshes it when it is pulled down from
/// its top, with the platform's own indicator, threshold and haptics.
public struct AcmePullToRefresh<Content: View>: View {
    private let refreshing: Bool
    private let label: String?
    private let onRefresh: () -> Void
    private let content: () -> Content

    @State private var refresh = PullRefresh()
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

        ScrollView(.vertical) {
            VStack(alignment: .leading, spacing: 0) {
                // The platform shows its indicator for a pull alone.
                if refreshing, !refresh.pulled {
                    AcmeSpinner(size: .sm, label: resolvedLabel)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, theme.space.s2)
                }
                content()
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .refreshable { await refresh.pull(onRefresh) }
        .tint(theme.colors.accentDefault)
        .onChange(of: refreshing, initial: true) { _, now in
            refresh.refreshing = now
            if now {
                UIAccessibility.post(notification: .announcement, argument: resolvedLabel)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityAction(named: SwiftUI.Text(resolvedLabel)) {
            if !refreshing { onRefresh() }
        }
    }
}

/// Keeps the platform's indicator, which stays while its action runs, as long as the app says that
/// it refreshes.
@MainActor
@Observable
final class PullRefresh {
    private(set) var pulled = false
    @ObservationIgnored private var waiting: CheckedContinuation<Void, Never>?

    @ObservationIgnored var refreshing = false {
        didSet {
            guard !refreshing else { return }
            waiting?.resume()
            waiting = nil
        }
    }

    func pull(_ onRefresh: () -> Void) async {
        guard !refreshing else { return }
        pulled = true
        defer { pulled = false }
        onRefresh()
        // Time for the app's answer to reach the view. An app that had nothing to do gives none.
        try? await Task.sleep(for: .milliseconds(50))
        guard refreshing else { return }
        await withCheckedContinuation { waiting = $0 }
    }
}
