import SwiftUI

public enum StatDeltaTone: String, Sendable, Hashable, CaseIterable {
    case neutral
    case success
    case danger
}

/// Displays a KPI metric with a label, tabular-numeral value, optional trend delta, description, and inline sparkline.
public struct AcmeStatCard: View {
    private let label: String
    private let value: String
    private let delta: String?
    private let deltaTone: StatDeltaTone
    private let description: String?
    private let sparkline: [Double]?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String,
        value: String,
        delta: String? = nil,
        deltaTone: StatDeltaTone = .neutral,
        description: String? = nil,
        sparkline: [Double]? = nil
    ) {
        self.label = label
        self.value = value
        self.delta = delta
        self.deltaTone = deltaTone
        self.description = description
        self.sparkline = sparkline
    }

    private var deltaColor: Color {
        let c = theme.colors
        switch deltaTone {
        case .success: return c.statusSuccess
        case .danger: return c.statusDanger
        case .neutral: return c.textSecondary
        }
    }

    private var sparklineTone: SparklineTone {
        switch deltaTone {
        case .success: return .success
        case .danger: return .danger
        case .neutral: return .accent
        }
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)

        VStack(alignment: .leading, spacing: theme.space.s2) {
            AcmeText(label, variant: .detail, tone: .secondary)

            HStack(alignment: .bottom, spacing: theme.space.s3) {
                HStack(alignment: .firstTextBaseline, spacing: theme.space.s2) {
                    AcmeText(value, variant: .title, tone: .primary)
                        .monospacedDigit()
                    if let delta {
                        AcmeText.styled(delta, variant: .detail, tone: .inherit, color: deltaColor)
                            .monospacedDigit()
                    }
                }

                Spacer(minLength: 0)

                if let sparkline, !sparkline.isEmpty {
                    AcmeSparkline(
                        data: sparkline,
                        label: labels.trend.replacingOccurrences(of: "{name}", with: label),
                        variant: .line,
                        tone: sparklineTone
                    )
                }
            }

            if let description {
                AcmeText(description, variant: .detail, tone: .secondary)
            }
        }
        .padding(theme.space.s4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(shape.fill(c.backgroundSurface))
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .combine)
    }
}
