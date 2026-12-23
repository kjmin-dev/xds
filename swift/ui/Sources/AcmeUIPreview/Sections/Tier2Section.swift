import AcmeUI
import SwiftUI

struct Tier2Section: View {
    @State private var selectedBar: String? = "docs"
    @Environment(\.acmeTheme) private var theme

    var body: some View {
        PreviewSection("Tier 2 Data Visualization") {
            VStack(alignment: .leading, spacing: theme.space.s5) {
                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("BarList", variant: .label, tone: .secondary)
                    AcmeBarList(
                        label: "Top pages",
                        items: [
                            AcmeBarListItem(id: "docs", label: "/docs/tokens", value: 4280, formattedValue: "4,280"),
                            AcmeBarListItem(id: "components", label: "/components/table", value: 3140, formattedValue: "3,140"),
                            AcmeBarListItem(id: "themes", label: "/themes/indigo", value: 1920, formattedValue: "1,920"),
                            AcmeBarListItem(id: "cli", label: "/cli/create", value: 1180, formattedValue: "1,180"),
                        ],
                        tone: .accent,
                        size: .md,
                        showValues: true,
                        sort: true,
                        onSelect: { selectedBar = $0 }
                    )
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("Chart (Area & Bar & Donut)", variant: .label, tone: .secondary)
                    AcmeChart(
                        label: "Weekly requests",
                        variant: .area,
                        series: [
                            AcmeChartSeries(id: "api", label: "API", data: [120, 148, 134, 186, 210, 195, 240]),
                            AcmeChartSeries(id: "web", label: "Web", data: [80, 94, 102, 118, 130, 124, 152]),
                        ],
                        categories: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                        height: 180
                    )

                    AcmeChart(
                        label: "Quarterly deploys",
                        variant: .bar,
                        series: [
                            AcmeChartSeries(id: "ios", label: "iOS", data: [24, 31, 28, 36]),
                            AcmeChartSeries(id: "web", label: "Web", data: [38, 42, 46, 54]),
                        ],
                        categories: ["Q1", "Q2", "Q3", "Q4"],
                        height: 160
                    )

                    AcmeChart(
                        label: "Net change",
                        variant: .bar,
                        series: [
                            AcmeChartSeries(id: "net", label: "Net", data: [18, -12, 0, 27, -6], colorIndex: 3),
                        ],
                        categories: ["Mon", "Tue", "Wed", "Thu", "Fri"],
                        height: 160
                    )

                    AcmeChart(
                        label: "Temperature",
                        variant: .line,
                        series: [
                            AcmeChartSeries(id: "low", label: "Low", data: [-6, -2, 1, -3, 4], colorIndex: 1),
                            AcmeChartSeries(id: "high", label: "High", data: [2, 5, 9, 4, 12], colorIndex: 5),
                        ],
                        categories: ["Mon", "Tue", "Wed", "Thu", "Fri"],
                        height: 160
                    )

                    AcmeChart(
                        label: "Traffic share",
                        variant: .donut,
                        series: [
                            AcmeChartSeries(id: "share", label: "Channel", data: [48, 28, 16, 8]),
                        ],
                        categories: ["Direct", "Search", "Referral", "Social"],
                        height: 160
                    )
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("Tracker", variant: .label, tone: .secondary)
                    AcmeTracker(
                        label: "API uptime (14 days)",
                        segments: [
                            AcmeTrackerSegment(id: "d1", tone: .success, label: "Day 1: Operational"),
                            AcmeTrackerSegment(id: "d2", tone: .success, label: "Day 2: Operational"),
                            AcmeTrackerSegment(id: "d3", tone: .success, label: "Day 3: Operational"),
                            AcmeTrackerSegment(id: "d4", tone: .warning, label: "Day 4: Degraded"),
                            AcmeTrackerSegment(id: "d5", tone: .success, label: "Day 5: Operational"),
                            AcmeTrackerSegment(id: "d6", tone: .success, label: "Day 6: Operational"),
                            AcmeTrackerSegment(id: "d7", tone: .danger, label: "Day 7: Outage"),
                            AcmeTrackerSegment(id: "d8", tone: .info, label: "Day 8: Maintenance"),
                            AcmeTrackerSegment(id: "d9", tone: .success, label: "Day 9: Operational"),
                            AcmeTrackerSegment(id: "d10", tone: .success, label: "Day 10: Operational"),
                            AcmeTrackerSegment(id: "d11", tone: .empty, label: "Day 11: No data"),
                            AcmeTrackerSegment(id: "d12", tone: .success, label: "Day 12: Operational"),
                        ],
                        size: .md
                    )
                }
            }
        }
    }
}
