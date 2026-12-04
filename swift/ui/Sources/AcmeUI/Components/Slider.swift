import SwiftUI

/// Continuous or stepped range slider with VoiceOver adjustable action support.
public struct AcmeSlider: View {
    private let label: String?
    @Binding private var value: Double
    private let min: Double
    private let max: Double
    private let step: Double
    private let disabled: Bool
    private let showValue: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled

    public init(
        label: String? = nil,
        value: Binding<Double>,
        min: Double = 0,
        max: Double = 100,
        step: Double = 1,
        disabled: Bool = false,
        showValue: Bool = false
    ) {
        self.label = label
        self._value = value
        self.min = min
        self.max = Swift.max(min + 0.0001, max)
        self.step = Swift.max(0.0001, step)
        self.disabled = disabled
        self.showValue = showValue
    }

    private var clampedFraction: CGFloat {
        let clamped = Swift.max(min, Swift.min(max, value))
        return CGFloat((clamped - min) / (max - min))
    }

    private func quantized(_ raw: Double) -> Double {
        let clamped = Swift.max(min, Swift.min(max, raw))
        let steps = ((clamped - min) / step).rounded()
        return Swift.max(min, Swift.min(max, min + steps * step))
    }

    private var formattedValue: String {
        if step >= 1 && value.rounded() == value {
            return String(Int(value))
        }
        return String(format: "%.1f", value)
    }

    public var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let thumb = theme.sizes.sliderThumb
        let trackHeight = theme.sizes.sliderTrack

        VStack(alignment: .leading, spacing: theme.space.s1_5) {
            if label != nil || showValue {
                HStack {
                    if let label {
                        AcmeText(
                            label,
                            variant: .label,
                            tone: .inherit,
                            color: inactive ? c.textDisabled : c.textPrimary
                        )
                    }
                    Spacer(minLength: 0)
                    if showValue {
                        AcmeText(
                            formattedValue,
                            variant: .label,
                            tone: .inherit,
                            color: inactive ? c.textDisabled : c.textSecondary
                        )
                    }
                }
            }

            GeometryReader { proxy in
                let usable = Swift.max(1, proxy.size.width - thumb)
                let thumbX = usable * clampedFraction

                ZStack(alignment: .leading) {
                    Capsule()
                        .fill(c.sliderTrack)
                        .frame(height: trackHeight)
                        .padding(.horizontal, thumb / 2)

                    Capsule()
                        .fill(inactive ? c.sliderDisabledFill : c.sliderFill)
                        .frame(width: thumbX + thumb / 2, height: trackHeight)
                        .padding(.leading, thumb / 2)

                    Circle()
                        .fill(c.sliderThumb)
                        .frame(width: thumb, height: thumb)
                        .overlay(
                            Circle().strokeBorder(
                                inactive ? c.sliderDisabledFill : c.sliderThumbBorder,
                                lineWidth: theme.border.widthThick
                            )
                        )
                        .acmeShadow(theme.shadow.subtle)
                        .offset(x: thumbX)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .contentShape(Rectangle())
                .gesture(
                    DragGesture(minimumDistance: 0)
                        .onChanged { gesture in
                            guard !inactive else { return }
                            let fraction = Double((gesture.location.x - thumb / 2) / usable)
                            value = quantized(min + fraction * (max - min))
                        }
                )
            }
            .frame(height: Swift.max(theme.sizes.targetMin, thumb))
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label ?? "Slider")
        .accessibilityValue(formattedValue)
        .accessibilityAdjustableAction { direction in
            guard !inactive else { return }
            switch direction {
            case .increment:
                value = quantized(value + step)
            case .decrement:
                value = quantized(value - step)
            @unknown default:
                break
            }
        }
    }
}
