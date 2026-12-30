import AcmeUI
import SwiftUI

struct Tier1Section: View {
    @State private var selectedDate: CalendarDate? = previewReferenceDate
    @State private var domain = "acme"
    @Environment(\.acmeTheme) private var theme

    var body: some View {
        PreviewSection("Tier 1 Components") {
            VStack(alignment: .leading, spacing: theme.space.s5) {
                AcmeButtonGroup(label: "Alignment", attached: true) {
                    AcmeButton("Left", variant: .secondary, size: .sm) {}
                    AcmeButton("Center", variant: .secondary, size: .sm) {}
                    AcmeButton("Right", variant: .secondary, size: .sm) {}
                }

                AcmeSplitButton(
                    label: "Deploy",
                    items: [
                        SplitButtonItem(id: "staging", label: "Deploy to staging"),
                        SplitButtonItem(id: "canary", label: "Canary rollout"),
                        SplitButtonItem(id: "rollback", label: "Rollback", danger: true),
                    ],
                    variant: .primary,
                    size: .md,
                    onPress: {},
                    onSelect: { _ in }
                )

                AcmeInputGroup(startAddon: "https://", endAddon: ".acme.dev") {
                    AcmeTextField(value: $domain, placeholder: "workspace")
                }

                HStack(spacing: theme.space.s4) {
                    AcmeStatusDot(tone: .success, size: .md, pulse: true, label: "Operational")
                    AcmeStatusDot(tone: .warning, size: .md, label: "Degraded")
                    AcmeStatusDot(tone: .danger, size: .md, label: "Outage")
                }

                AcmeMeter(
                    value: 74,
                    label: "Storage used",
                    min: 0,
                    max: 100,
                    low: 30,
                    high: 80,
                    optimum: 20,
                    valueLabel: "74%"
                )

                HStack(spacing: theme.space.s4) {
                    AcmeSparkline(
                        data: [12, 18, 15, 24, 21, 30, 34],
                        label: "Weekly signups",
                        variant: .line,
                        tone: .success
                    )
                    AcmeSparkline(
                        data: [4, 7, 5, 9, 6, 11, 8],
                        label: "Daily deploys",
                        variant: .bar,
                        tone: .accent
                    )
                }

                AcmeStatCard(
                    label: "Active workspaces",
                    value: "12,480",
                    delta: "+14.2%",
                    deltaTone: .success,
                    description: "Compared to previous 30 days",
                    sparkline: [84, 92, 88, 96, 104, 112, 124]
                )

                AcmeDescriptionList(
                    items: [
                        DescriptionItem(term: "Region", description: "us-west-2"),
                        DescriptionItem(term: "Runtime", description: "Swift 6.0"),
                        DescriptionItem(term: "Plan", description: "Enterprise"),
                    ],
                    layout: .horizontal
                )

                AcmeTimeline(
                    items: [
                        TimelineItem(
                            id: "1",
                            title: "Release tagged",
                            description: "v2.4.0 cut from main branch.",
                            timestamp: "10:15",
                            tone: .accent
                        ),
                        TimelineItem(
                            id: "2",
                            title: "Checks passed",
                            description: "All 11 client suites verified.",
                            timestamp: "10:24",
                            tone: .success
                        ),
                        TimelineItem(
                            id: "3",
                            title: "Canary warning",
                            description: "Elevated p99 latency in eu-west.",
                            timestamp: "10:31",
                            tone: .warning
                        ),
                    ]
                )

                AcmeCalendar(
                    label: "Release calendar",
                    value: $selectedDate,
                    isDateUnavailable: isWeekend,
                    today: previewReferenceDate
                )
            }
        }
    }
}

/// Whether `day` is a Saturday or a Sunday.
private func isWeekend(_ day: CalendarDate) -> Bool {
    let first = CalendarDate.firstWeekdayOffset(year: day.year, month: day.month)
    return [0, 6].contains((first + day.day - 1) % 7)
}
