import SwiftUI

public enum TimelineTone: String, Sendable, Hashable, CaseIterable {
    case neutral
    case accent
    case success
    case warning
    case danger
}

public struct TimelineItem: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let title: String
    public let description: String?
    public let timestamp: String?
    public let tone: TimelineTone

    public init(
        id: String,
        title: String,
        description: String? = nil,
        timestamp: String? = nil,
        tone: TimelineTone = .neutral
    ) {
        self.id = id
        self.title = title
        self.description = description
        self.timestamp = timestamp
        self.tone = tone
    }
}

/// Displays a chronological vertical list of events with status markers, connecting rails, timestamps, and descriptions.
public struct AcmeTimeline: View {
    private let items: [TimelineItem]

    @Environment(\.acmeTheme) private var theme

    public init(items: [TimelineItem]) {
        self.items = items
    }

    private func dotColor(for tone: TimelineTone) -> Color {
        let c = theme.colors
        switch tone {
        case .accent: return c.textAccent
        case .success: return c.statusSuccess
        case .warning: return c.statusWarning
        case .danger: return c.statusDanger
        case .neutral: return c.textSecondary
        }
    }

    public var body: some View {
        let c = theme.colors

        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                let isLast = index == items.count - 1
                HStack(alignment: .top, spacing: theme.space.s3) {
                    VStack(spacing: theme.space.s1) {
                        Circle()
                            .fill(dotColor(for: item.tone))
                            .frame(width: 10, height: 10)
                            .padding(.top, 6)

                        if !isLast {
                            Rectangle()
                                .fill(c.borderDefault)
                                .frame(width: theme.border.widthThin)
                                .frame(minHeight: theme.space.s4, maxHeight: .infinity)
                        }
                    }
                    .accessibilityHidden(true)

                    VStack(alignment: .leading, spacing: theme.space.s1) {
                        HStack(alignment: .firstTextBaseline, spacing: theme.space.s2) {
                            AcmeText(item.title, variant: .bodyStrong, tone: .primary)
                            Spacer(minLength: theme.space.s2)
                            if let timestamp = item.timestamp {
                                AcmeText.styled(timestamp, variant: .detail, tone: .inherit, color: c.textTertiary)
                            }
                        }

                        if let description = item.description {
                            AcmeText(description, variant: .detail, tone: .secondary)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.bottom, isLast ? 0 : theme.space.s4)
                }
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityElement(children: .combine)
            }
        }
    }
}
