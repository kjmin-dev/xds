import AcmeUI
import SwiftUI

public struct FeedbackSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var toastOpen = false
    @State private var queue: [ToastEntry] = []

    public init() {}

    public var body: some View {
        PreviewSection("Feedback & Indicators", description: "Badges, banners, progress, skeletons, and toasts.") {
            VStack(alignment: .leading, spacing: theme.space.s3) {
                HStack(spacing: theme.space.s2) {
                    AcmeBadge("Neutral", tone: .neutral)
                    AcmeBadge("Accent", tone: .accent, dot: true)
                    AcmeBadge("Success", tone: .success, icon: .check)
                    AcmeBadge("Warning", tone: .warning)
                    AcmeBadge("Danger", tone: .danger)
                }

                HStack(spacing: theme.space.s4) {
                    AcmeCountBadge(count: 4)
                    AcmeCountBadge(count: 120, max: 99)
                    AcmeCountBadge(count: 7) {
                        AcmeIcon(.bell, size: .md)
                    }
                    AcmeSpinner(size: .sm)
                    AcmeSpinner(size: .md)
                    AcmeSpinner(size: .lg)
                }

                AcmeProgressBar(value: 68, label: "Upload progress")
                AcmeProgressBar(label: "Search")

                VStack(spacing: theme.space.s2) {
                    AcmeBanner("Sync is running in the background.", title: "Info", tone: .info)
                    AcmeBanner("All design tokens passed contrast checks.", tone: .success, onDismiss: {})
                    AcmeBanner("Two overrides use deprecated tokens.", tone: .warning, action: BannerAction(label: "Review", onPress: {}))
                    AcmeBanner("Unable to save changes.", tone: .danger, onDismiss: {})
                }

                HStack(spacing: theme.space.s3) {
                    AcmeSkeleton(shape: .circle, width: 40, height: 40)
                    VStack(alignment: .leading, spacing: theme.space.s1_5) {
                        AcmeSkeleton(shape: .text, width: 140)
                        AcmeSkeleton(shape: .text, width: 200)
                    }
                }
                AcmeSkeleton(shape: .rect, height: 56)

                AcmeEmptyState(
                    icon: .inboxIconFallback,
                    title: "No notifications yet",
                    description: "Updates from your team will appear here."
                ) {
                    AcmeButton("Refresh", variant: .secondary, size: .sm) {}
                }

                AcmeToastBanner(message: "Saved to design system.", actionLabel: "Undo") {}
                ForEach(ToastTone.allCases.filter { $0 != .neutral }, id: \.self) { tone in
                    AcmeToastBanner(message: "This toast says \(tone.rawValue).", tone: tone)
                }

                HStack(spacing: theme.space.s2) {
                    AcmeButton("Show Toast", variant: .secondary, size: .sm) {
                        toastOpen = true
                    }
                    AcmeButton("Enqueue Toast", variant: .secondary, size: .sm) {
                        queue.append(ToastEntry(message: "Queued item #\(queue.count + 1)", tone: .success))
                    }
                }
                AcmeToast(open: $toastOpen, message: "Toast triggered from preview.")
                AcmeToastQueue(toasts: queue) { id in
                    queue.removeAll { $0.id == id }
                }
            }
        }
    }
}

private extension IconName {
    static var inboxIconFallback: IconName { .bell }
}
