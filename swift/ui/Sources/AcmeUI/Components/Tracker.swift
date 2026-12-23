import SwiftUI

public enum AcmeTrackerTone: String, Sendable, Hashable, CaseIterable {
    case success
    case warning
    case danger
    case info
    case empty
}

public enum AcmeTrackerSize: String, Sendable, Hashable, CaseIterable {
    case sm
    case md
    case lg
}

public struct AcmeTrackerSegment: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let tone: AcmeTrackerTone
    public let label: String?

    public init(id: String, tone: AcmeTrackerTone, label: String? = nil) {
        self.id = id
        self.tone = tone
        self.label = label
    }
}

/// Compact horizontal strip of status blocks showing uptime, health, or discrete interval states.
public struct AcmeTracker: View {
    private let label: String
    private let segments: [AcmeTrackerSegment]
    private let size: AcmeTrackerSize?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        label: String,
        segments: [AcmeTrackerSegment],
        size: AcmeTrackerSize? = nil
    ) {
        self.label = label
        self.segments = segments
        self.size = size
    }

    private var resolvedSize: AcmeTrackerSize {
        size ?? defaults.tracker.size ?? .md
    }

    private var stripHeight: CGFloat {
        switch resolvedSize {
        case .sm: return 16
        case .md: return 24
        case .lg: return 32
        }
    }

    private func toneColor(_ tone: AcmeTrackerTone, colors c: ColorTokens) -> Color {
        switch tone {
        case .success: return c.trackerSuccess
        case .warning: return c.trackerWarning
        case .danger: return c.trackerDanger
        case .info: return c.trackerInfo
        case .empty: return c.trackerEmpty
        }
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)

        HStack(spacing: 2) {
            ForEach(segments) { segment in
                shape
                    .fill(toneColor(segment.tone, colors: c))
                    .frame(minWidth: 2, maxWidth: .infinity, maxHeight: .infinity)
                    .accessibilityElement()
                    .accessibilityLabel(segment.label ?? "")
                    .accessibilityHidden(segment.label == nil)
            }
        }
        .frame(height: stripHeight)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
}
