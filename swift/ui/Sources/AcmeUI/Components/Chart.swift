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
    @Environment(\.locale) private var locale
    @Environment(\.layoutDirection) private var layoutDirection
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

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

    /// A color of the palette, counted from 1. Past its last they come round again.
    private func color(_ number: Int, colors c: ColorTokens) -> Color {
        let pal = palette(colors: c)
        return pal[(((number - 1) % pal.count) + pal.count) % pal.count]
    }

    private func seriesColor(_ s: AcmeChartSeries, index: Int, colors c: ColorTokens) -> Color {
        color(s.colorIndex ?? (index + 1), colors: c)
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

        var start = -CGFloat.pi / 2
        var result: [PieSlice] = []
        for (i, val) in raw.enumerated() {
            let sweep = min(CGFloat.pi * 1.9999, CGFloat(val / total) * CGFloat.pi * 2)
            let end = start + sweep
            let sliceLabel = categories.map { i < $0.count } == true
                ? Self.category(i, in: categories)
                : "\(first.label) \(i + 1)"
            result.append(
                PieSlice(
                    label: sliceLabel,
                    // The series' color is the first slice's, and the others follow it.
                    color: color((first.colorIndex ?? 1) + i, colors: c),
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
                    drawCartesian(context: &context, size: size, colors: c)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: height)
            .accessibilityElement(children: .ignore)
            .accessibilityAddTraits(.isImage)
            .accessibilityLabel(label)
            .accessibilityValue(
                Self.spokenValues(
                    series: series, categories: categories, circular: isCircular, locale: locale)
            )

            if showLegend {
                legendView(slices: slices, colors: c)
            }
        }
        .accessibilityElement(children: .contain)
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
        size: CGSize,
        colors c: ColorTokens
    ) {
        let bars = resolvedVariant == .bar
        let mirrored = layoutDirection == .rightToLeft
        let scale = ChartScale(values: series.flatMap(\.data), line: resolvedVariant == .line)
        let count = max(series.map(\.data.count).max() ?? 0, categories?.count ?? 0)
        let font = theme.resolvedFont(theme.typography.footnote, dynamicTypeSize: dynamicTypeSize)
        // A stored closure may not hold the context that is passed in.
        let resolver = context
        let resolve = { (text: String) in
            resolver.resolve(SwiftUI.Text(text).font(font).foregroundColor(c.chartAxis))
        }
        let ticks = scale.ticks.map { (value: $0, text: resolve(Self.text($0, locale: locale))) }
        let names = (showAxis ? categories ?? [] : []).map(resolve)
        let width = { (text: GraphicsContext.ResolvedText) in text.measure(in: size).width }
        let line = ticks.first?.text.measure(in: size).height ?? 0

        // The labels have the room they take: under the plot, beside it, and past the first and
        // the last point of a line, which are at its very edges.
        let inset = showAxis ? line / 2 : theme.space.s1
        let overhang = { (text: GraphicsContext.ResolvedText?) in bars ? 0 : text.map(width).map { $0 / 2 } ?? 0 }
        let axis = showAxis ? (ticks.map { width($0.text) }.max() ?? 0) + theme.space.s1_5 : 0
        let start = max(axis, overhang(names.first), theme.space.s1)
        let end = max(overhang(names.last), theme.space.s1)
        let bottom = names.isEmpty ? inset : line + theme.space.s1_5
        let area = CGRect(
            x: mirrored ? end : start, y: inset,
            width: max(1, size.width - start - end), height: max(1, size.height - inset - bottom))
        let plot = ChartPlot(area: area, scale: scale, count: count, bars: bars, mirrored: mirrored)

        let rule = { (y: CGFloat) in
            Path { path in
                path.move(to: CGPoint(x: area.minX, y: y))
                path.addLine(to: CGPoint(x: area.maxX, y: y))
            }
        }
        for tick in ticks {
            let y = plot.y(tick.value)
            if showGrid, tick.value != 0 {
                context.stroke(rule(y), with: .color(c.chartGrid), lineWidth: theme.border.widthThin)
            }
            if showAxis {
                let x = mirrored ? area.maxX + theme.space.s1_5 : area.minX - theme.space.s1_5
                context.draw(tick.text, at: CGPoint(x: x, y: y), anchor: mirrored ? .leading : .trailing)
            }
        }

        var taken: CGFloat?
        for (index, name) in names.enumerated() {
            let x = plot.x(index)
            let half = width(name) / 2
            // A name that would run into the last one is left out: its value is still read out.
            if let taken, mirrored ? x + half > taken : x - half < taken { continue }
            context.draw(name, at: CGPoint(x: x, y: size.height - line / 2), anchor: .center)
            taken = mirrored ? x - half - theme.space.s1 : x + half + theme.space.s1
        }

        for (index, item) in series.enumerated() {
            let color = seriesColor(item, index: index, colors: c)
            if bars {
                for (category, value) in item.data.enumerated() {
                    guard let bar = plot.bar(
                        value, category: category, series: index, of: series.count,
                        gap: theme.space.s0_5)
                    else { continue }
                    let radius = min(theme.space.s0_5, bar.width / 2, bar.height / 2)
                    context.fill(Path(roundedRect: bar, cornerRadius: radius), with: .color(color))
                }
                continue
            }
            for run in plot.runs(item.data) {
                if resolvedVariant == .area, let first = run.first, let last = run.last {
                    let fill = Path { path in
                        path.move(to: CGPoint(x: first.x, y: plot.zero))
                        path.addLines([CGPoint(x: first.x, y: plot.zero)] + run)
                        path.addLine(to: CGPoint(x: last.x, y: plot.zero))
                        path.closeSubpath()
                    }
                    context.fill(fill, with: .color(color.opacity(0.18)))
                }
                let width = theme.border.widthThick
                if run.count == 1, let point = run.first {
                    // A value between two that are missing has no line to be on.
                    let dot = CGRect(origin: point, size: .zero).insetBy(dx: -width, dy: -width)
                    context.fill(Path(ellipseIn: dot), with: .color(color))
                    continue
                }
                context.stroke(
                    Path { $0.addLines(run) },
                    with: .color(color),
                    style: StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round)
                )
            }
        }
        // Over the bars, which start at it.
        if scale.holdsZero {
            context.stroke(rule(plot.zero), with: .color(c.chartAxis), lineWidth: theme.border.widthThin)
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
                        AcmeText.styled(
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

/// The values a chart's vertical axis runs over. Zero is among its ticks, since bars and areas
/// start there, except under a line that would look flat from zero.
struct ChartScale: Equatable {
    let ticks: [Double]

    var lower: Double { ticks.first ?? 0 }
    var upper: Double { ticks.last ?? 1 }

    /// Whether zero is on it, and so the line the shapes stand on.
    var holdsZero: Bool { lower <= 0 && upper >= 0 }

    init(values: [Double], line: Bool = false) {
        let finite = values.filter(\.isFinite)
        var low = finite.min() ?? 0
        var high = finite.max() ?? 0
        if !line || !Self.looksFlatFromZero(low, high) {
            low = min(0, low)
            high = max(0, high)
        }
        guard high > low else {
            ticks = [0, 1]
            return
        }
        // Steps of 1, 2 or 5 times a power of ten, about four of them.
        let rough = (high - low) / 4
        // The labels have two decimals, so a step has no more: finer ones would read the same.
        let power = pow(10, max(-2, floor(log10(rough))))
        let step = [1, 2, 5, 10].map { $0 * power }.first { $0 >= rough * 0.999 } ?? 10 * power
        let first = Int(floor(low / step + 1e-9))
        let last = Int(ceil(high / step - 1e-9))
        ticks = (first...last).map { Double($0) * step }
    }

    /// Whether a line over these values would look flat on a scale from zero: they are all on one
    /// side of it, and less than a sixth of the way to the furthest apart, as spreadsheets have it.
    private static func looksFlatFromZero(_ low: Double, _ high: Double) -> Bool {
        low * high > 0 && high > low && high - low < max(abs(low), abs(high)) / 6
    }
}

/// Where the values of a line, area or bar chart are drawn, in the room between its axes.
struct ChartPlot {
    let area: CGRect
    let scale: ChartScale
    /// How many categories share the width.
    let count: Int
    let bars: Bool
    /// From right to left, the first category is on the right.
    let mirrored: Bool

    var zero: CGFloat { y(0) }
    var groupWidth: CGFloat { area.width / CGFloat(max(1, count)) }

    func y(_ value: Double) -> CGFloat {
        area.maxY - CGFloat((value - scale.lower) / (scale.upper - scale.lower)) * area.height
    }

    /// The middle of a category: of its group of bars, or the point of a line.
    func x(_ index: Int) -> CGFloat {
        let along: CGFloat = if bars {
            (CGFloat(index) + 0.5) * groupWidth
        } else if count > 1 {
            CGFloat(index) / CGFloat(count - 1) * area.width
        } else {
            area.width / 2
        }
        return mirrored ? area.maxX - along : area.minX + along
    }

    /// The bar of a value, from zero up or down. Zero has none.
    func bar(_ value: Double, category: Int, series: Int, of seriesCount: Int, gap: CGFloat) -> CGRect? {
        guard value.isFinite, value != 0 else { return nil }
        let room = groupWidth * 0.8
        let gaps = min(gap * CGFloat(seriesCount - 1), room / 2)
        let width = (room - gaps) / CGFloat(seriesCount)
        let step = width + (seriesCount > 1 ? gaps / CGFloat(seriesCount - 1) : 0)
        let place = CGFloat(mirrored ? seriesCount - 1 - series : series)
        let top = min(y(value), zero)
        return CGRect(
            x: x(category) - room / 2 + place * step, y: top, width: width,
            height: abs(y(value) - zero))
    }

    /// The points of a series, in runs that a value it does not have breaks.
    func runs(_ data: [Double]) -> [[CGPoint]] {
        var runs: [[CGPoint]] = [[]]
        for (index, value) in data.enumerated() {
            if value.isFinite {
                runs[runs.count - 1].append(CGPoint(x: x(index), y: y(value)))
            } else if runs.last?.isEmpty == false {
                runs.append([])
            }
        }
        return runs.filter { !$0.isEmpty }
    }
}

extension AcmeChart {
    /// The most decimals a value is written with.
    static func text(_ value: Double, locale: Locale) -> String {
        value.formatted(.number.precision(.fractionLength(0...2)).locale(locale))
    }

    /// Every value with its category and series, for assistive technology.
    static func spokenValues(
        series: [AcmeChartSeries], categories: [String]?, circular: Bool, locale: Locale
    ) -> String {
        let shown = circular ? Array(series.prefix(1)) : series
        let count = shown.map(\.data.count).max() ?? 0
        return (0..<count).map { index in
            let values = shown.compactMap { series -> String? in
                guard series.data.indices.contains(index), series.data[index].isFinite else { return nil }
                return "\(series.label) \(text(series.data[index], locale: locale))"
            }
            return "\(category(index, in: categories)): \(values.joined(separator: ", "))"
        }
        .joined(separator: "; ")
    }

    static func category(_ index: Int, in categories: [String]?) -> String {
        guard let categories, categories.indices.contains(index) else { return "\(index + 1)" }
        return categories[index]
    }
}
