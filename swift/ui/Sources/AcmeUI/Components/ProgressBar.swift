import SwiftUI

/// Linear determinate (0...100) or indeterminate (`value == nil`) progress bar.
public struct AcmeProgressBar: View {
    private let value: Double?
    private let label: String?

    @Environment(\.acmeTheme) private var theme

    public init(value: Double? = nil, label: String? = nil) {
        self.value = value
        self.label = label
    }

    private var fraction: Double? {
        guard let value else { return nil }
        let normalized = value > 1 ? value / 100.0 : value
        return max(0, min(1, normalized))
    }

    public var body: some View {
        let c = theme.colors
        let height = theme.sizes.progress
        let shape = Capsule()

        GeometryReader { proxy in
            ZStack(alignment: .leading) {
                shape.fill(c.progressTrack)
                if let fraction {
                    shape
                        .fill(c.progressFill)
                        .frame(width: proxy.size.width * fraction)
                        .animation(
                            theme.animation(theme.motion.easingStandard, duration: theme.motion.durationNormal),
                            value: fraction
                        )
                } else {
                    shape
                        .fill(c.progressFill)
                        .frame(width: proxy.size.width * 0.35)
                }
            }
        }
        .frame(height: height)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label ?? "Progress")
        .accessibilityValue(fraction.map { "\(Int(($0 * 100).rounded()))%" } ?? "In progress")
    }
}
