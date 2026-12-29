import SwiftUI

/// Continuous or stepped slider supporting a single value or a two-thumb range, with VoiceOver
/// adjustable action support.
public struct AcmeSlider: View {
    private enum Mode {
        case single(Binding<Double>)
        case range(Binding<ClosedRange<Double>>)
    }

    enum RangeThumb: Equatable {
        case lower
        case upper
    }

    private let label: String?
    private let mode: Mode
    private let min: Double
    private let max: Double
    private let step: Double
    private let disabled: Bool
    private let showValue: Bool
    private let onChangeEnd: ((Double) -> Void)?
    private let onValuesChangeEnd: ((ClosedRange<Double>) -> Void)?

    @State private var activeThumb: RangeThumb?
    @State private var change = SliderChange()
    /// SwiftUI sets it back as the drag ends, and as it is taken over by a scroll or the slider is
    /// disabled, which a drag does not say otherwise.
    @GestureState private var dragging = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.layoutDirection) private var layoutDirection

    /// - Parameter onChangeEnd: Called with the value once the person is done with a change: as a
    ///   press or a drag ends, and after a step of VoiceOver, where that changed it.
    public init(
        label: String? = nil,
        value: Binding<Double>,
        min: Double = 0,
        max: Double = 100,
        step: Double = 1,
        disabled: Bool = false,
        showValue: Bool = false,
        onChangeEnd: ((Double) -> Void)? = nil
    ) {
        self.label = label
        self.mode = .single(value)
        self.onChangeEnd = onChangeEnd
        self.onValuesChangeEnd = nil
        self.min = min
        self.max = Swift.max(min, max)
        self.step = Swift.max(0.0001, step)
        self.disabled = disabled
        self.showValue = showValue
    }

    /// - Parameter onValuesChangeEnd: Called with the bounds once the person is done with a change:
    ///   as a press or a drag ends, and after a step of VoiceOver, where that changed them.
    public init(
        label: String? = nil,
        values: Binding<ClosedRange<Double>>,
        min: Double = 0,
        max: Double = 100,
        step: Double = 1,
        disabled: Bool = false,
        showValue: Bool = false,
        onValuesChangeEnd: ((ClosedRange<Double>) -> Void)? = nil
    ) {
        self.label = label
        self.mode = .range(values)
        self.onChangeEnd = nil
        self.onValuesChangeEnd = onValuesChangeEnd
        self.min = min
        self.max = Swift.max(min, max)
        self.step = Swift.max(0.0001, step)
        self.disabled = disabled
        self.showValue = showValue
    }

    nonisolated static func quantize(_ raw: Double, min: Double, max: Double, step: Double) -> Double {
        let safeMax = Swift.max(min, max)
        guard raw.isFinite, safeMax > min else { return min }
        let safeStep = step.isFinite ? Swift.max(0.0001, step) : 0.0001
        let clamped = Swift.max(min, Swift.min(safeMax, raw))
        let steps = ((clamped - min) / safeStep).rounded()
        return Swift.max(min, Swift.min(safeMax, min + steps * safeStep))
    }

    nonisolated static func clampRange(
        _ range: ClosedRange<Double>,
        min: Double,
        max: Double,
        step: Double
    ) -> ClosedRange<Double> {
        let low = quantize(range.lowerBound, min: min, max: max, step: step)
        let high = quantize(range.upperBound, min: min, max: max, step: step)
        return Swift.min(low, high)...Swift.max(low, high)
    }

    /// Picks which thumb a drag should control, returning `nil` to defer locking when both thumbs
    /// overlap mid-track and the touch lands on their shared value.
    nonisolated static func pickThumb(
        for raw: Double,
        in range: ClosedRange<Double>,
        min: Double,
        max: Double
    ) -> RangeThumb? {
        guard raw.isFinite, max > min else { return nil }
        if range.lowerBound == range.upperBound {
            if range.upperBound >= max { return .lower }
            if range.lowerBound <= min { return .upper }
            if raw < range.lowerBound { return .lower }
            if raw > range.upperBound { return .upper }
            return nil
        }
        let distLower = abs(raw - range.lowerBound)
        let distUpper = abs(raw - range.upperBound)
        if distLower < distUpper { return .lower }
        if distUpper < distLower { return .upper }
        return raw < range.lowerBound ? .lower : .upper
    }

    nonisolated static func updateLower(
        _ raw: Double,
        in range: ClosedRange<Double>,
        min: Double,
        max: Double,
        step: Double
    ) -> ClosedRange<Double> {
        let current = clampRange(range, min: min, max: max, step: step)
        guard raw.isFinite else { return current }
        let q = quantize(raw, min: min, max: max, step: step)
        let nextLow = Swift.min(q, current.upperBound)
        return nextLow...current.upperBound
    }

    nonisolated static func updateUpper(
        _ raw: Double,
        in range: ClosedRange<Double>,
        min: Double,
        max: Double,
        step: Double
    ) -> ClosedRange<Double> {
        let current = clampRange(range, min: min, max: max, step: step)
        guard raw.isFinite else { return current }
        let q = quantize(raw, min: min, max: max, step: step)
        let nextHigh = Swift.max(q, current.lowerBound)
        return current.lowerBound...nextHigh
    }

    nonisolated static func formatValue(_ val: Double, step: Double) -> String {
        guard val.isFinite else { return "0" }
        if step >= 1 && val.rounded() == val {
            return String(Int(val))
        }
        return String(format: "%.1f", val)
    }

    nonisolated static func fraction(_ raw: Double, min: Double, max: Double) -> CGFloat {
        guard raw.isFinite, max > min else { return 0 }
        let clamped = Swift.max(min, Swift.min(max, raw))
        return CGFloat((clamped - min) / (max - min))
    }

    nonisolated static func dragFraction(
        locationX: CGFloat,
        width: CGFloat,
        thumbSize: CGFloat,
        layoutDirection: LayoutDirection
    ) -> Double {
        let usable = Swift.max(1, width - thumbSize)
        let raw = Double((locationX - thumbSize / 2) / usable)
        guard raw.isFinite else { return 0 }
        return layoutDirection == .rightToLeft ? 1 - raw : raw
    }

    private func fraction(_ raw: Double) -> CGFloat {
        Self.fraction(raw, min: min, max: max)
    }

    private func thumbCircle(inactive: Bool) -> some View {
        let c = theme.colors
        let thumb = theme.sizes.sliderThumb
        return Circle()
            .fill(c.sliderThumb)
            .frame(width: thumb, height: thumb)
            .overlay(
                Circle().strokeBorder(
                    inactive ? c.sliderDisabledFill : c.sliderThumbBorder,
                    lineWidth: theme.border.widthThick
                )
            )
            .acmeShadow(theme.shadow.subtle)
    }

    public var body: some View {
        Group {
            switch mode {
            case .single(let binding):
                singleBody(binding: binding)
            case .range(let binding):
                rangeBody(binding: binding)
            }
        }
        .onChange(of: dragging) {
            guard !dragging else { return }
            activeThumb = nil
            finish()
        }
    }

    private func set(_ next: Double, _ binding: Binding<Double>) {
        guard next != binding.wrappedValue else { return }
        change.value = next
        binding.wrappedValue = next
    }

    private func set(_ next: ClosedRange<Double>, _ binding: Binding<ClosedRange<Double>>) {
        guard next != binding.wrappedValue else { return }
        change.bounds = next
        binding.wrappedValue = next
    }

    private func finish() {
        change.end(onChangeEnd, onValuesChangeEnd)
    }

    private func headerRow(valueText: String, inactive: Bool) -> some View {
        let c = theme.colors
        return Group {
            if label != nil || showValue {
                HStack {
                    if let label {
                        AcmeText.styled(
                            label,
                            variant: .label,
                            tone: .inherit,
                            color: inactive ? c.textDisabled : c.textPrimary
                        )
                    }
                    Spacer(minLength: 0)
                    if showValue {
                        AcmeText.styled(
                            valueText,
                            variant: .label,
                            tone: .inherit,
                            color: inactive ? c.textDisabled : c.textSecondary
                        )
                    }
                }
            }
        }
    }

    private func singleBody(binding: Binding<Double>) -> some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let thumb = theme.sizes.sliderThumb
        let trackHeight = theme.sizes.sliderTrack
        let rawCurrent = binding.wrappedValue
        let current = rawCurrent.isFinite ? Swift.max(min, Swift.min(max, rawCurrent)) : min
        let formatted = Self.formatValue(current, step: step)

        return VStack(alignment: .leading, spacing: theme.space.s1_5) {
            headerRow(valueText: formatted, inactive: inactive)

            GeometryReader { proxy in
                let usable = Swift.max(1, proxy.size.width - thumb)
                let thumbX = usable * fraction(current)

                ZStack(alignment: .leading) {
                    Capsule()
                        .fill(c.sliderTrack)
                        .frame(height: trackHeight)
                        .padding(.horizontal, thumb / 2)

                    Capsule()
                        .fill(inactive ? c.sliderDisabledFill : c.sliderFill)
                        .frame(width: Swift.max(0, thumbX), height: trackHeight)
                        .padding(.leading, thumb / 2)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    thumbCircle(inactive: inactive)
                        .padding(.leading, thumbX)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .contentShape(Rectangle())
                .gesture(
                    DragGesture(minimumDistance: 0)
                        .updating($dragging) { _, dragging, _ in dragging = true }
                        .onChanged { gesture in
                            guard !inactive, max > min else { return }
                            let f = Self.dragFraction(
                                locationX: gesture.location.x,
                                width: proxy.size.width,
                                thumbSize: thumb,
                                layoutDirection: layoutDirection
                            )
                            let quantized = Self.quantize(
                                min + f * (max - min),
                                min: min,
                                max: max,
                                step: step
                            )
                            set(quantized, binding)
                        }
                )
            }
            .frame(height: Swift.max(theme.sizes.targetMin, thumb))
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label ?? "")
        .accessibilityValue(formatted)
        .modifier(
            ConditionalAdjustableAction(enabled: !inactive) { direction in
                guard !inactive, max > min else { return }
                switch direction {
                case .increment:
                    set(Self.quantize(current + step, min: min, max: max, step: step), binding)
                case .decrement:
                    set(Self.quantize(current - step, min: min, max: max, step: step), binding)
                @unknown default:
                    break
                }
                finish()
            }
        )
        .disabled(inactive)
    }

    private func rangeBody(binding: Binding<ClosedRange<Double>>) -> some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let thumb = theme.sizes.sliderThumb
        let trackHeight = theme.sizes.sliderTrack
        let clamped = Self.clampRange(binding.wrappedValue, min: min, max: max, step: step)
        let lowerText = Self.formatValue(clamped.lowerBound, step: step)
        let upperText = Self.formatValue(clamped.upperBound, step: step)
        let rangeText = "\(lowerText) – \(upperText)"
        let startLabel = label.map { "\($0), \(labels.start)" } ?? labels.start
        let endLabel = label.map { "\($0), \(labels.end)" } ?? labels.end

        return VStack(alignment: .leading, spacing: theme.space.s1_5) {
            headerRow(valueText: rangeText, inactive: inactive)
                .accessibilityHidden(true)

            GeometryReader { proxy in
                let usable = Swift.max(1, proxy.size.width - thumb)
                let lowerX = usable * fraction(clamped.lowerBound)
                let upperX = usable * fraction(clamped.upperBound)

                ZStack(alignment: .leading) {
                    Capsule()
                        .fill(c.sliderTrack)
                        .frame(height: trackHeight)
                        .padding(.horizontal, thumb / 2)
                        .accessibilityHidden(true)

                    Capsule()
                        .fill(inactive ? c.sliderDisabledFill : c.sliderFill)
                        .frame(width: Swift.max(0, upperX - lowerX), height: trackHeight)
                        .padding(.leading, lowerX + thumb / 2)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .accessibilityHidden(true)

                    thumbCircle(inactive: inactive)
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(startLabel)
                        .accessibilityValue(lowerText)
                        .modifier(
                            ConditionalAdjustableAction(enabled: !inactive) { direction in
                                guard !inactive, max > min else { return }
                                switch direction {
                                case .increment:
                                    let next = Self.updateLower(
                                        clamped.lowerBound + step,
                                        in: clamped,
                                        min: min,
                                        max: max,
                                        step: step
                                    )
                                    set(next, binding)
                                case .decrement:
                                    let next = Self.updateLower(
                                        clamped.lowerBound - step,
                                        in: clamped,
                                        min: min,
                                        max: max,
                                        step: step
                                    )
                                    set(next, binding)
                                @unknown default:
                                    break
                                }
                                finish()
                            }
                        )
                        .disabled(inactive)
                        .padding(.leading, lowerX)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    thumbCircle(inactive: inactive)
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(endLabel)
                        .accessibilityValue(upperText)
                        .modifier(
                            ConditionalAdjustableAction(enabled: !inactive) { direction in
                                guard !inactive, max > min else { return }
                                switch direction {
                                case .increment:
                                    let next = Self.updateUpper(
                                        clamped.upperBound + step,
                                        in: clamped,
                                        min: min,
                                        max: max,
                                        step: step
                                    )
                                    set(next, binding)
                                case .decrement:
                                    let next = Self.updateUpper(
                                        clamped.upperBound - step,
                                        in: clamped,
                                        min: min,
                                        max: max,
                                        step: step
                                    )
                                    set(next, binding)
                                @unknown default:
                                    break
                                }
                                finish()
                            }
                        )
                        .disabled(inactive)
                        .padding(.leading, upperX)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .contentShape(Rectangle())
                .gesture(
                    DragGesture(minimumDistance: 0)
                        .updating($dragging) { _, dragging, _ in dragging = true }
                        .onChanged { gesture in
                            guard !inactive, max > min else { return }
                            let f = Self.dragFraction(
                                locationX: gesture.location.x,
                                width: proxy.size.width,
                                thumbSize: thumb,
                                layoutDirection: layoutDirection
                            )
                            let raw = min + f * (max - min)
                            let current = Self.clampRange(
                                binding.wrappedValue,
                                min: min,
                                max: max,
                                step: step
                            )
                            guard let picked = activeThumb ?? Self.pickThumb(
                                for: raw,
                                in: current,
                                min: min,
                                max: max
                            ) else {
                                return
                            }
                            if activeThumb == nil {
                                activeThumb = picked
                            }
                            let next: ClosedRange<Double>
                            switch picked {
                            case .lower:
                                next = Self.updateLower(
                                    raw,
                                    in: current,
                                    min: min,
                                    max: max,
                                    step: step
                                )
                            case .upper:
                                next = Self.updateUpper(
                                    raw,
                                    in: current,
                                    min: min,
                                    max: max,
                                    step: step
                                )
                            }
                            set(next, binding)
                        }
                )
            }
            .frame(height: Swift.max(theme.sizes.targetMin, thumb))
        }
        .accessibilityElement(children: .contain)
        .disabled(inactive)
    }
}

/// What a change that is still going on has set the slider to last. Its end tells the same.
struct SliderChange {
    var value: Double?
    var bounds: ClosedRange<Double>?

    /// Tells of the end, unless nothing changed.
    mutating func end(
        _ onChangeEnd: ((Double) -> Void)?, _ onValuesChangeEnd: ((ClosedRange<Double>) -> Void)?
    ) {
        let last = self
        self = SliderChange()
        if let value = last.value { onChangeEnd?(value) }
        if let bounds = last.bounds { onValuesChangeEnd?(bounds) }
    }
}

private struct ConditionalAdjustableAction: ViewModifier {
    let enabled: Bool
    let handler: (AccessibilityAdjustmentDirection) -> Void

    func body(content: Content) -> some View {
        if enabled {
            content.accessibilityAdjustableAction(handler)
        } else {
            content
        }
    }
}
