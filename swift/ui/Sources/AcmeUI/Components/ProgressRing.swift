import SwiftUI

public enum ProgressRingSize: String, CaseIterable, Sendable, Hashable {
    case sm
    case md
    case lg
}

/// Determinate circular progress indicator from 0 to 1 for uploads, downloads, and timers.
public struct AcmeProgressRing: View {
    private let value: Double
    private let label: String
    private let size: ProgressRingSize?
    private let showValue: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        value: Double,
        label: String,
        size: ProgressRingSize? = nil,
        showValue: Bool = false
    ) {
        self.value = value
        self.label = label
        self.size = size
        self.showValue = showValue
    }

    nonisolated static func clampedFraction(_ raw: Double) -> Double {
        guard raw.isFinite else { return 0 }
        return max(0, min(1, raw))
    }

    nonisolated static func percent(for raw: Double) -> Int {
        Int((clampedFraction(raw) * 100).rounded())
    }

    public var body: some View {
        let c = theme.colors
        let resolvedSize = size ?? defaults.progressRing.size ?? .md
        let clamped = Self.clampedFraction(value)
        let pct = Self.percent(for: value)
        let diameter: CGFloat = switch resolvedSize {
        case .sm: theme.sizes.progressRingSm
        case .md: theme.sizes.progressRingMd
        case .lg: theme.sizes.progressRingLg
        }
        let stroke: CGFloat = switch resolvedSize {
        case .sm: 3
        case .md: 4
        case .lg: 5
        }

        let ring = ZStack {
            Circle()
                .stroke(c.progressTrack, lineWidth: stroke)

            Circle()
                .trim(from: 0, to: clamped)
                .stroke(
                    c.progressFill,
                    style: StrokeStyle(lineWidth: stroke, lineCap: .round)
                )
                .rotationEffect(.degrees(-90))
                .opacity(clamped > 0 ? 1 : 0)
                .animation(
                    theme.animation(
                        theme.motion.easingStandard,
                        duration: theme.motion.durationNormal
                    ),
                    value: clamped
                )
        }
        .padding(stroke / 2)
        .frame(width: diameter, height: diameter)
        .overlay {
            if showValue && resolvedSize != .sm {
                AcmeText.styled(
                    "\(pct)%",
                    variant: resolvedSize == .lg ? .label : .footnote,
                    tone: .inherit,
                    color: c.textPrimary,
                    alignment: .center,
                    lineLimit: 1
                )
                .monospacedDigit()
                .accessibilityHidden(true)
            }
        }

        Group {
            if showValue && resolvedSize == .sm {
                HStack(spacing: theme.space.s2) {
                    ring
                    AcmeText.styled(
                        "\(pct)%",
                        variant: .footnote,
                        tone: .inherit,
                        color: c.textSecondary,
                        lineLimit: 1
                    )
                    .monospacedDigit()
                    .accessibilityHidden(true)
                }
            } else {
                ring
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityValue("\(pct)%")
    }
}
