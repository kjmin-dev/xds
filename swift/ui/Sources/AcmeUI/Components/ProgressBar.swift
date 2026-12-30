import SwiftUI

/// How far along something is (0...1, or 0...100), which `label` names. Without a `value` the work
/// is of unknown length: a part of the bar goes across it, and assistive technology hears no
/// percentage.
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
                } else if theme.reducedMotion {
                    // Nothing goes across the bar: the whole of it has a paler fill.
                    shape.fill(c.progressFill).opacity(0.5)
                } else {
                    PassingFill(width: proxy.size.width)
                }
            }
            .clipShape(shape)
        }
        .frame(height: height)
        // The system's own progress view, which it reads in its language.
        .accessibilityRepresentation {
            ProgressView(value: fraction) { Text(label ?? "") }
        }
    }
}

/// The part that comes in at the start of a bar and leaves at its end, over and over.
private struct PassingFill: View {
    /// The bar's own width.
    let width: CGFloat

    @Environment(\.acmeTheme) private var theme
    @State private var passed = false

    var body: some View {
        let part = width * 2 / 5
        Capsule()
            .fill(theme.colors.progressFill)
            .frame(width: part)
            // SwiftUI mirrors the offset where people read from right to left.
            .offset(x: passed ? width : -part)
            .onAppear {
                withAnimation(
                    theme.animation(theme.motion.easingStandard, duration: theme.motion.durationPulse)?
                        .repeatForever(autoreverses: false)
                ) {
                    passed = true
                }
            }
    }
}
