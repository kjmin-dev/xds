//! Tier 2 data visualization components preview section.

use nsh_core::prelude::*;

use super::section_card;
use crate::components::tier2::{
    BarList, BarListItem, BarListSize, BarListTone, Chart, ChartSeries, ChartVariant, Tracker,
    TrackerSegment, TrackerSize, TrackerTone,
};
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();

    let bar_list = BarList::new(
        "Top traffic sources",
        [
            BarListItem::new("direct", "Direct", 420.0).formatted_value("420 visits"),
            BarListItem::new("search", "Search", 310.0).formatted_value("310 visits"),
            BarListItem::new("referral", "Referral", 185.0).formatted_value("185 visits"),
        ],
    )
    .tone(BarListTone::Accent)
    .size(BarListSize::Md);

    let area_chart = Chart::new(
        "Monthly revenue",
        [
            ChartSeries::new("revenue", "Revenue", [32.0, 44.0, 38.0, 56.0, 62.0, 74.0]),
            ChartSeries::new("costs", "Costs", [21.0, 24.0, 26.0, 30.0, 31.0, 35.0]),
        ],
    )
    .variant(ChartVariant::Area)
    .categories(["Jan", "Feb", "Mar", "Apr", "May", "Jun"])
    .height(180.0);

    let bar_chart = Chart::new(
        "Quarterly result",
        [
            ChartSeries::new("north", "North", [18.0, -6.0, 0.0, 24.0]),
            ChartSeries::new("south", "South", [9.0, 12.0, -11.0, 15.0]).color_index(4),
        ],
    )
    .variant(ChartVariant::Bar)
    .categories(["Q1", "Q2", "Q3", "Q4"])
    .height(180.0);

    let donut_chart = Chart::new(
        "Regional share",
        [ChartSeries::new("share", "Share", [42.0, 28.0, 19.0, 11.0])],
    )
    .variant(ChartVariant::Donut)
    .categories(["NA", "EU", "APAC", "Other"])
    .height(160.0);

    let tracker = Tracker::new(
        "API uptime",
        [
            TrackerSegment::new("d1", TrackerTone::Success).label("Day 1: Operational"),
            TrackerSegment::new("d2", TrackerTone::Success).label("Day 2: Operational"),
            TrackerSegment::new("d3", TrackerTone::Warning).label("Day 3: Degraded"),
            TrackerSegment::new("d4", TrackerTone::Success).label("Day 4: Operational"),
            TrackerSegment::new("d5", TrackerTone::Danger).label("Day 5: Outage"),
            TrackerSegment::new("d6", TrackerTone::Info).label("Day 6: Maintenance"),
            TrackerSegment::new("d7", TrackerTone::Empty).label("Day 7: No data"),
        ],
    )
    .size(TrackerSize::Md);

    section_card(
        "Tier 2 Data Visualization",
        "BarList, Chart (line, area, bar, pie, donut), and Tracker.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(bar_list)
            .child(area_chart)
            .child(bar_chart)
            .child(donut_chart)
            .child(tracker),
    )
}
