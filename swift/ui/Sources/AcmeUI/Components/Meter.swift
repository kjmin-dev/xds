import SwiftUI

public enum MeterTone: String, Sendable, Hashable, CaseIterable {
    case auto
    case accent
    case success
    case warning
    case danger
}

/// Displays a scalar measurement within a known range with optional low, high, and optimum thresholds.
public struct AcmeMeter: View {
    private let value: Double
    private let label: String
    private let minValue: Double
    private let maxValue: Double
    private let low: Double?
    private let high: Double?
    private let optimum: Double?
    private let valueLabel: String?
    private let tone: MeterTone?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        value: Double,
        label: String,
        min: Double = 0,
        max: Double = 100,
        low: Double? = nil,
        high: Double? = nil,
        optimum: Double? = nil,
        valueLabel: String? = nil,
        tone: MeterTone? = nil
    ) {
        self.value = value
        self.label = label
        self.minValue = min
        self.maxValue = max
        self.low = low
        self.high = high
        self.optimum = optimum
        self.valueLabel = valueLabel
        self.tone = tone
    }

    private var clampedValue: Double {
        Swift.min(maxValue, Swift.max(minValue, value))
    }

    private var fraction: Double {
        let span = maxValue - minValue
        guard span > 0 else { return 0 }
        return Swift.max(0, Swift.min(1, (clampedValue - minValue) / span))
    }

    private var resolvedTone: MeterTone {
        let inputTone = tone ?? defaults.meter.tone ?? .auto
        if inputTone != .auto { return inputTone }
        if low == nil && high == nil { return .accent }
        let lo = low ?? minValue
        let hi = high ?? maxValue
        let opt = optimum ?? (minValue + maxValue) / 2
        func region(_ n: Double) -> Int {
            n < lo ? 0 : (n > hi ? 2 : 1)
        }
        let distance = abs(region(clampedValue) - region(opt))
        if distance == 0 { return .success }
        if distance == 1 { return .warning }
        return .danger
    }

    private var fillColor: Color {
        let c = theme.colors
        switch resolvedTone {
        case .success: return c.statusSuccess
        case .warning: return c.statusWarning
        case .danger: return c.statusDanger
        case .auto, .accent: return c.progressFill
        }
    }

    public var body: some View {
        let c = theme.colors
        let shape = Capsule()

        VStack(alignment: .leading, spacing: theme.space.s2) {
            HStack(alignment: .firstTextBaseline, spacing: theme.space.s2) {
                AcmeText(label, variant: .label, tone: .primary)
                Spacer(minLength: theme.space.s2)
                if let valueLabel {
                    AcmeText(valueLabel, variant: .detail, tone: .secondary)
                        .monospacedDigit()
                }
            }

            GeometryReader { proxy in
                ZStack(alignment: .leading) {
                    shape.fill(c.progressTrack)
                    shape
                        .fill(fillColor)
                        .frame(width: proxy.size.width * fraction)
                }
            }
            .frame(height: theme.sizes.progress)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityValue(valueLabel ?? "\(Int((fraction * 100).rounded()))%")
    }
}
