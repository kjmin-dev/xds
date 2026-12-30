import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

@MainActor
final class ChartTests: XCTestCase {
    private let area = CGRect(x: 40, y: 10, width: 300, height: 200)

    private func plot(
        _ values: [Double], count: Int, bars: Bool = true, mirrored: Bool = false
    ) -> ChartPlot {
        ChartPlot(
            area: area, scale: ChartScale(values: values), count: count, bars: bars, mirrored: mirrored)
    }

    func testTicksIncludeZeroAndCoverTheValues() {
        XCTAssertEqual(ChartScale(values: [120, 240, 80]).ticks, [0, 100, 200, 300])
        XCTAssertEqual(ChartScale(values: [-30, 45]).ticks, [-40, -20, 0, 20, 40, 60])
        XCTAssertEqual(ChartScale(values: [-8, -3]).ticks, [-8, -6, -4, -2, 0])
        XCTAssertEqual(ChartScale(values: [0, 0]).ticks, [0, 1])
        XCTAssertEqual(ChartScale(values: [.nan, .infinity]).ticks, [0, 1])
        XCTAssertEqual(ChartScale(values: [0.31, 0.12]).ticks.first, 0)
    }

    // behavior: Chart.showsCloseValues
    func testALineOfCloseValuesIsDrawnOverThemAndNotFromZero() {
        let close = [98.2, 98.6, 99.1, 98.9]
        XCTAssertEqual(ChartScale(values: close, line: true).ticks, [98, 98.5, 99, 99.5])
        XCTAssertFalse(ChartScale(values: close, line: true).holdsZero)
        XCTAssertEqual(ChartScale(values: close).lower, 0)
        XCTAssertEqual(ChartScale(values: [60, 100], line: true).lower, 0)
        XCTAssertEqual(ChartScale(values: [7, 7], line: true).lower, 0)
        XCTAssertEqual(ChartScale(values: [98.2, 98.201], line: true).ticks.count, 2)
    }

    // behavior: Chart.alignsLabels
    func testCategoriesAreInTheMiddleOfTheirBarsAndUnderTheirPoints() throws {
        for mirrored in [false, true] {
            let bars = plot([10, 20, 30], count: 3, mirrored: mirrored)
            for category in 0..<3 {
                let group = (0..<2).compactMap {
                    bars.bar(10, category: category, series: $0, of: 2, gap: 2)
                }
                let frame = try XCTUnwrap(group.first).union(try XCTUnwrap(group.last))
                XCTAssertEqual(frame.midX, bars.x(category), accuracy: 0.01)
            }
            let line = plot([10, 20, 30], count: 3, bars: false, mirrored: mirrored)
            let points = try XCTUnwrap(line.runs([10, 20, 30]).first)
            XCTAssertEqual(points.map(\.x), (0..<3).map(line.x))
        }
        XCTAssertGreaterThan(plot([1], count: 3, mirrored: true).x(0), plot([1], count: 3).x(0))

        // On the screen: the ink of the name is centered under the bar of its category.
        for direction in [LayoutDirection.leftToRight, .rightToLeft] {
            let pixels = try drawn(data: [0, 20], categories: ["", "HHHH"], axis: true, direction: direction)
            let color = UIColor(defaultTheme.light.chart1)
            let bar = pixels.columns(rows: 0..<pixels.height) { Pixels.near($0, color) }
            let bottom = try XCTUnwrap(
                (0..<pixels.height).last { row in bar.contains { Pixels.near(pixels[$0, row], color) } })
            // Under the line of zero, on the side of the bar.
            let half = direction == .leftToRight ? 195..<380 : 10..<195
            let name = pixels.columns(rows: bottom + 6..<bottom + 30, within: half) { $0[0] < 0.8 }
            let (from, to) = (try XCTUnwrap(name.first), try XCTUnwrap(name.last))
            XCTAssertGreaterThan(to - from, 15)
            XCTAssertEqual(
                Double(from + to) / 2, Double(try XCTUnwrap(bar.first) + bar.last!) / 2, accuracy: 1.5)
        }
    }

    // behavior: Chart.drawsFromZero
    func testBarsStartAtZeroAndGoBothWays() throws {
        let plot = plot([-20, 0, 40], count: 3)
        let up = try XCTUnwrap(plot.bar(40, category: 2, series: 0, of: 1, gap: 2))
        let down = try XCTUnwrap(plot.bar(-20, category: 0, series: 0, of: 1, gap: 2))
        XCTAssertEqual(up.maxY, plot.zero, accuracy: 0.01)
        XCTAssertEqual(down.minY, plot.zero, accuracy: 0.01)
        XCTAssertEqual(up.height, 2 * down.height, accuracy: 0.01)
        XCTAssertNil(plot.bar(0, category: 1, series: 0, of: 1, gap: 2))
        XCTAssertNil(plot.bar(.nan, category: 1, series: 0, of: 1, gap: 2))

        // On the screen: the color of the series over and under the axis, and none for zero.
        let pixels = try drawn(data: [-20, 0, 20], categories: nil, axis: false, direction: .leftToRight)
        let color = UIColor(defaultTheme.light.chart1)
        func rows(_ x: Int) -> [Int] {
            (0..<pixels.height).filter { Pixels.near(pixels[x, $0], color) }
        }
        let negative = rows(65)
        let positive = rows(325)
        XCTAssertGreaterThan(negative.count, 100)
        XCTAssertEqual(Double(negative.count), Double(positive.count), accuracy: 3)
        XCTAssertEqual(rows(195), [])
        XCTAssertLessThan(try XCTUnwrap(positive.last), try XCTUnwrap(negative.first) + 2)
    }

    /// A bar chart as it is drawn, 390 points wide.
    private func drawn(
        data: [Double], categories: [String]?, axis: Bool, direction: LayoutDirection
    ) throws -> Pixels {
        let hosted = HostedView(
            AcmeTheme(colorScheme: .light) {
                AcmeChart(
                    label: "Balance", variant: .bar,
                    series: [AcmeChartSeries(id: "a", label: "A", data: data)],
                    categories: categories, height: 300, showGrid: false, showLegend: false,
                    showAxis: axis)
            }
            .environment(\.layoutDirection, direction))
        return try XCTUnwrap(hosted.image(of: hosted.window.bounds).flatMap(Pixels.init))
    }

    // behavior: Chart.readsValues
    func testEveryValueIsReadWithItsSeriesAndCategory() {
        func value(_ variant: AcmeChartVariant, locale: String) -> String? {
            HostedView(
                AcmeTheme {
                    AcmeChart(
                        label: "Deploys", variant: variant,
                        series: [
                            AcmeChartSeries(id: "ios", label: "iOS", data: [1240.5, -3]),
                            AcmeChartSeries(id: "web", label: "Web", data: [38, 42]),
                        ],
                        categories: ["Q1", "Q2"])
                }
                .environment(\.locale, Locale(identifier: locale))
            )
            .element("Deploys")?.accessibilityValue
        }
        for variant in [AcmeChartVariant.bar, .line, .area] {
            XCTAssertEqual(value(variant, locale: "en_US"), "Q1: iOS 1,240.5, Web 38; Q2: iOS -3, Web 42")
        }
        XCTAssertEqual(value(.bar, locale: "de_DE"), "Q1: iOS 1.240,5, Web 38; Q2: iOS -3, Web 42")
        XCTAssertEqual(value(.donut, locale: "en_US"), "Q1: iOS 1,240.5; Q2: iOS -3")
    }

    func testTheSlicesStartAtTheColorOfTheSeries() throws {
        let c = defaultTheme.light
        // The first slice is the right half, and the second the left one.
        for (colorIndex, right, left) in [
            (nil, c.chart1, c.chart2), (3, c.chart3, c.chart4), (6, c.chart6, c.chart1),
        ] {
            for variant in [AcmeChartVariant.pie, .donut] {
                let hosted = HostedView(
                    AcmeTheme(colorScheme: .light) {
                        AcmeChart(
                            label: "Share", variant: variant,
                            series: [
                                AcmeChartSeries(id: "a", label: "A", data: [1, 1], colorIndex: colorIndex)
                            ],
                            height: 300, showLegend: false)
                    })
                let pixels = try XCTUnwrap(hosted.image(of: hosted.window.bounds).flatMap(Pixels.init))
                func shows(_ color: Color, _ half: Range<Int>) -> Bool {
                    let wanted = UIColor(color)
                    return !pixels.columns(rows: 0..<pixels.height, within: half) {
                        Pixels.near($0, wanted)
                    }.isEmpty
                }
                XCTAssertTrue(shows(right, 200..<380), "\(variant) \(String(describing: colorIndex))")
                XCTAssertTrue(shows(left, 10..<190), "\(variant) \(String(describing: colorIndex))")
            }
        }
    }

    func testLinesBreakAtAValueTheyDoNotHave() {
        let plot = plot([1, 2, 3], count: 4, bars: false)
        XCTAssertEqual(plot.runs([1, .nan, 2, 3]).map(\.count), [1, 2])
        XCTAssertEqual(plot.runs([]).count, 0)
    }
}
