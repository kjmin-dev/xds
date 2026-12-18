import SwiftUI

public enum SparklineVariant: String, Sendable, Hashable, CaseIterable {
    case line
    case bar
}

public enum SparklineTone: String, Sendable, Hashable, CaseIterable {
    case accent
    case success
    case danger
    case neutral
}

/// Renders an inline compact trend line or mini bar chart without axes or legends.
public struct AcmeSparkline: View {
    private let data: [Double]
    private let label: String
    private let variant: SparklineVariant?
    private let tone: SparklineTone?
    private let width: CGFloat
    private let height: CGFloat

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        data: [Double],
        label: String,
        variant: SparklineVariant? = nil,
        tone: SparklineTone? = nil,
        width: CGFloat = 96,
        height: CGFloat = 28
    ) {
        self.data = data
        self.label = label
        self.variant = variant
        self.tone = tone
        self.width = width
        self.height = height
    }

    private var resolvedVariant: SparklineVariant {
        variant ?? defaults.sparkline.variant ?? .line
    }

    private var resolvedTone: SparklineTone {
        tone ?? defaults.sparkline.tone ?? .accent
    }

    private var strokeColor: Color {
        let c = theme.colors
        switch resolvedTone {
        case .success: return c.statusSuccess
        case .danger: return c.statusDanger
        case .neutral: return c.textSecondary
        case .accent: return c.textAccent
        }
    }

    public var body: some View {
        let finite = data.filter(\.isFinite)

        GeometryReader { proxy in
            let w = proxy.size.width
            let h = proxy.size.height

            if !finite.isEmpty {
                switch resolvedVariant {
                case .line:
                    linePath(values: finite, width: w, height: h)
                        .stroke(
                            strokeColor,
                            style: StrokeStyle(lineWidth: 1.75, lineCap: .round, lineJoin: .round)
                        )
                case .bar:
                    barPath(values: finite, width: w, height: h)
                        .fill(strokeColor)
                }
            }
        }
        .frame(width: width, height: height)
        .accessibilityElement(children: .ignore)
        .accessibilityAddTraits(.isImage)
        .accessibilityLabel(label)
    }

    private func linePath(values: [Double], width: CGFloat, height: CGFloat) -> Path {
        let pad: CGFloat = 2
        let innerW = max(1, width - pad * 2)
        let innerH = max(1, height - pad * 2)
        var path = Path()

        if values.count == 1 {
            let midY = pad + innerH / 2
            path.move(to: CGPoint(x: pad, y: midY))
            path.addLine(to: CGPoint(x: width - pad, y: midY))
            return path
        }

        let minVal = values.min() ?? 0
        let maxVal = values.max() ?? 0
        let span = maxVal - minVal

        for (index, value) in values.enumerated() {
            let x = pad + (CGFloat(index) / CGFloat(values.count - 1)) * innerW
            let ratio = span == 0 ? 0.5 : (value - minVal) / span
            let y = pad + (1 - CGFloat(ratio)) * innerH
            let point = CGPoint(x: x, y: y)
            if index == 0 {
                path.move(to: point)
            } else {
                path.addLine(to: point)
            }
        }
        return path
    }

    private func barPath(values: [Double], width: CGFloat, height: CGFloat) -> Path {
        let minVal = min(0, values.min() ?? 0)
        let maxVal = values.max() ?? 0
        let span = maxVal - minVal
        let gap: CGFloat = values.count > 1 ? 2 : 0
        let barWidth = max(1, (width - gap * CGFloat(values.count - 1)) / CGFloat(values.count))
        var path = Path()

        for (index, value) in values.enumerated() {
            let ratio = span == 0 ? 0.5 : max(0.08, (value - minVal) / span)
            let barHeight = max(2, CGFloat(ratio) * height)
            let rect = CGRect(
                x: CGFloat(index) * (barWidth + gap),
                y: height - barHeight,
                width: barWidth,
                height: barHeight
            )
            path.addRoundedRect(in: rect, cornerSize: CGSize(width: 1, height: 1))
        }
        return path
    }
}
