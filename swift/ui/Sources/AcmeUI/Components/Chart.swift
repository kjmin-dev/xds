import SwiftUI

public enum AcmeChartVariant: String, Sendable, Hashable, CaseIterable {
    case line
    case area
    case bar
    case pie
    case donut
}

public struct AcmeChartSeries: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let label: String
    public let data: [Double]
    public let colorIndex: Int?

    public init(
        id: String,
        label: String,
        data: [Double],
        colorIndex: Int? = nil
    ) {
        self.id = id
        self.label = label
        self.data = data
        self.colorIndex = colorIndex
    }
}

/// Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts.
public struct AcmeChart: View {
    private let label: String
    private let variant: AcmeChartVariant?
    private let series: [AcmeChartSeries]
    private let categories: [String]?
    private let height: CGFloat
    private let showGrid: Bool
    private let showLegend: Bool
    private let showAxis: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        label: String,
        variant: AcmeChartVariant? = nil,
        series: [AcmeChartSeries],
        categories: [String]? = nil,
        height: CGFloat = 220,
        showGrid: Bool = true,
        showLegend: Bool = true,
        showAxis: Bool = true
    ) {
        self.label = label
        self.variant = variant
        self.series = series
        self.categories = categories
        self.height = height
        self.showGrid = showGrid
        self.showLegend = showLegend
        self.showAxis = showAxis
    }

    private var resolvedVariant: AcmeChartVariant {
        variant ?? defaults.chart.variant ?? .line
    }

    private var isCircular: Bool {
        resolvedVariant == .pie || resolvedVariant == .donut
    }

    private func palette(colors c: ColorTokens) -> [Color] {
        [c.chart1, c.chart2, c.chart3, c.chart4, c.chart5, c.chart6]
    }

    private func seriesColor(_ s: AcmeChartSeries, index: Int, colors c: ColorTokens) -> Color {
        let pal = palette(colors: c)
        let raw = s.colorIndex ?? (index + 1)
        let slot = (((raw - 1) % pal.count) + pal.count) % pal.count
        return pal[slot]
    }

    private static func formatTick(_ value: Double) -> String {
        let rounded = (value * 100).rounded() / 100
        if rounded.rounded() == rounded {
            return String(Int64(rounded))
        }
        return String(rounded)
    }

    private struct PieSlice {
        let label: String
        let color: Color
        let startAngle: CGFloat
        let endAngle: CGFloat
    }

    private func computeSlices(colors c: ColorTokens) -> [PieSlice] {
        guard isCircular, let first = series.first, !first.data.isEmpty else { return [] }
        let raw = first.data.map { $0.isFinite && $0 > 0 ? $0 : 0.0 }
        let total = raw.reduce(0.0, +)
        guard total > 0 else { return [] }

        let pal = palette(colors: c)
        var start = -CGFloat.pi / 2
        var result: [PieSlice] = []
        for (i, val) in raw.enumerated() {
            let sweep = min(CGFloat.pi * 1.9999, CGFloat(val / total) * CGFloat.pi * 2)
            let end = start + sweep
            let sliceLabel = (categories != nil && i < categories!.count)
                ? categories![i]
                : "\(first.label) \(i + 1)"
            result.append(
                PieSlice(
                    label: sliceLabel,
                    color: pal[i % pal.count],
                    startAngle: start,
                    endAngle: end
                )
            )
            start = end
        }
        return result
    }

    public var body: some View {
        let c = theme.colors
        let slices = computeSlices(colors: c)

        VStack(alignment: .leading, spacing: theme.space.s2) {
            Canvas { context, size in
                let w = size.width
                let h = size.height
                guard w > 1, h > 1 else { return }

                if isCircular {
                    drawCircular(context: &context, width: w, height: h, slices: slices, colors: c)
                } else {
                    drawCartesian(context: &context, width: w, height: h, colors: c)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: height)
            .accessibilityElement(children: .ignore)
            .accessibilityAddTraits(.isImage)
            .accessibilityLabel(label)

            if showLegend {
                legendView(slices: slices, colors: c)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private func drawCircular(
        context: inout GraphicsContext,
        width: CGFloat,
        height: CGFloat,
        slices: [PieSlice],
        colors c: ColorTokens
    ) {
        let cx = width / 2
        let cy = height / 2
        let center = CGPoint(x: cx, y: cy)
        let outerR = max(20, min(width, height) / 2 - 12)
        let innerR = resolvedVariant == .donut ? outerR * 0.55 : 0

        for slice in slices {
            var path = Path()
            if innerR > 0 {
                path.addArc(
                    center: center,
                    radius: outerR,
                    startAngle: .radians(Double(slice.startAngle)),
                    endAngle: .radians(Double(slice.endAngle)),
                    clockwise: false
                )
                path.addArc(
                    center: center,
                    radius: innerR,
                    startAngle: .radians(Double(slice.endAngle)),
                    endAngle: .radians(Double(slice.startAngle)),
                    clockwise: true
                )
                path.closeSubpath()
            } else {
                path.move(to: center)
                path.addArc(
                    center: center,
                    radius: outerR,
                    startAngle: .radians(Double(slice.startAngle)),
                    endAngle: .radians(Double(slice.endAngle)),
                    clockwise: false
                )
                path.closeSubpath()
            }
            context.fill(path, with: .color(slice.color))
            context.stroke(path, with: .color(c.backgroundSurface), lineWidth: 1.5)
        }
    }

    private func drawCartesian(
        context: inout GraphicsContext,
        width: CGFloat,
        height: CGFloat,
        colors c: ColorTokens
    ) {
        let padLeft: CGFloat = showAxis ? 36 : 8
        let padRight: CGFloat = 12
        let padTop: CGFloat = 12
        let padBottom: CGFloat = showAxis ? 22 : 8
        let innerW = max(1, width - padLeft - padRight)
        let innerH = max(1, height - padTop - padBottom)

        var values: [Double] = []
        for s in series {
            for v in s.data where v.isFinite {
                values.append(v)
            }
        }
        let minVal = values.isEmpty ? 0.0 : Swift.min(0.0, values.min() ?? 0.0)
        let maxVal = values.isEmpty ? 100.0 : (values.max() ?? 100.0)
        let span = maxVal == minVal ? 1.0 : (maxVal - minVal)
        let ticks = (0...3).map { i in minVal + (span / 3.0) * Double(i) }

        if showGrid {
            for idx in 0..<ticks.count {
                let y = padTop + (1.0 - CGFloat(idx) / 3.0) * innerH
                var line = Path()
                line.move(to: CGPoint(x: padLeft, y: y))
                line.addLine(to: CGPoint(x: width - padRight, y: y))
                context.stroke(line, with: .color(c.chartGrid), lineWidth: 1)
            }
        }

        if showAxis {
            for (idx, tick) in ticks.enumerated() {
                let y = padTop + (1.0 - CGFloat(idx) / 3.0) * innerH
                let text = Text(Self.formatTick(tick))
                    .font(.system(size: 10))
                    .foregroundColor(c.chartAxis)
                context.draw(text, at: CGPoint(x: padLeft - 6, y: y), anchor: .trailing)
            }

            if let categories, !categories.isEmpty {
                for (idx, cat) in categories.enumerated() {
                    let x: CGFloat = categories.count == 1
                        ? padLeft + innerW / 2
                        : padLeft + (CGFloat(idx) / CGFloat(categories.count - 1)) * innerW
                    let text = Text(cat)
                        .font(.system(size: 10))
                        .foregroundColor(c.chartAxis)
                    context.draw(text, at: CGPoint(x: x, y: height - 8), anchor: .center)
                }
            }
        }

        if resolvedVariant == .area || resolvedVariant == .line {
            let baseY = height - padBottom
            for (idx, s) in series.enumerated() {
                guard !s.data.isEmpty else { continue }
                let color = seriesColor(s, index: idx, colors: c)
                var points: [CGPoint] = []
                for (i, v) in s.data.enumerated() {
                    let safe = v.isFinite ? v : minVal
                    let x: CGFloat = s.data.count == 1
                        ? padLeft + innerW / 2
                        : padLeft + (CGFloat(i) / CGFloat(s.data.count - 1)) * innerW
                    let y = padTop + (1.0 - CGFloat((safe - minVal) / span)) * innerH
                    points.append(CGPoint(x: x, y: y))
                }

                if resolvedVariant == .area, let firstPt = points.first, let lastPt = points.last {
                    var area = Path()
                    area.move(to: CGPoint(x: firstPt.x, y: baseY))
                    for pt in points {
                        area.addLine(to: pt)
                    }
                    area.addLine(to: CGPoint(x: lastPt.x, y: baseY))
                    area.closeSubpath()
                    context.fill(area, with: .color(color.opacity(0.18)))
                }

                var line = Path()
                for (i, pt) in points.enumerated() {
                    if i == 0 {
                        line.move(to: pt)
                    } else {
                        line.addLine(to: pt)
                    }
                }
                context.stroke(
                    line,
                    with: .color(color),
                    style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round)
                )
            }
        } else if resolvedVariant == .bar {
            let maxCount = series.reduce(0) { Swift.max($0, $1.data.count) }
            guard maxCount > 0, !series.isEmpty else { return }
            let groupW = innerW / CGFloat(maxCount)
            let groupPad = min(10, groupW * 0.2)
            let gap: CGFloat = series.count > 1 ? 2 : 0
            let barW = max(2, (groupW - groupPad - gap * CGFloat(series.count - 1)) / CGFloat(series.count))

            for i in 0..<maxCount {
                let startX = padLeft + CGFloat(i) * groupW + groupPad / 2
                for (sIdx, s) in series.enumerated() {
                    let raw = i < s.data.count ? s.data[i] : 0.0
                    let safe = raw.isFinite ? raw : 0.0
                    let barH = max(2, CGFloat((safe - minVal) / span) * innerH)
                    let rect = CGRect(
                        x: startX + CGFloat(sIdx) * (barW + gap),
                        y: padTop + innerH - barH,
                        width: barW,
                        height: barH
                    )
                    let path = Path(roundedRect: rect, cornerRadius: 2)
                    context.fill(path, with: .color(seriesColor(s, index: sIdx, colors: c)))
                }
            }
        }
    }

    @ViewBuilder
    private func legendView(slices: [PieSlice], colors c: ColorTokens) -> some View {
        let items: [(id: String, label: String, color: Color)] = isCircular
            ? slices.enumerated().map { (id: "slice-\($0.offset)", label: $0.element.label, color: $0.element.color) }
            : series.enumerated().map { (id: $0.element.id, label: $0.element.label, color: seriesColor($0.element, index: $0.offset, colors: c)) }

        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: theme.space.s3) {
                ForEach(items, id: \.id) { entry in
                    HStack(spacing: theme.space.s1) {
                        Circle()
                            .fill(entry.color)
                            .frame(width: 10, height: 10)
                        AcmeText(
                            entry.label,
                            variant: .detail,
                            tone: .inherit,
                            color: c.textSecondary,
                            lineLimit: 1
                        )
                    }
                }
            }
        }
    }
}
