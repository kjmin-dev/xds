use gpui_kit::{App, Div, ParentElement as _};

use crate::BarList;
use crate::BarListItem;
use crate::BarListSize;
use crate::BarListTone;
use crate::Chart;
use crate::ChartSeries;
use crate::ChartVariant;
use crate::Table;
use crate::TableColumn;
use crate::TableRow;
use crate::Tracker;
use crate::TrackerSegment;
use crate::TrackerSize;
use crate::TrackerTone;

use super::{Look, section};

pub fn render(look: Look, _cx: &App) -> Div {
    section("Tier 2 Data Visualization & Table", look.t)
        .child(
            BarList::new(
                "Top traffic sources",
                [
                    BarListItem::new("direct", "Direct", 420.0).formatted_value("420 visits"),
                    BarListItem::new("search", "Search", 310.0).formatted_value("310 visits"),
                    BarListItem::new("referral", "Referral", 185.0).formatted_value("185 visits"),
                ],
            )
            .tone(BarListTone::Accent)
            .size(BarListSize::Md),
        )
        .child(
            Chart::new(
                "Monthly revenue",
                [
                    ChartSeries::new("revenue", "Revenue", [32.0, 44.0, 38.0, 56.0, 62.0, 74.0]),
                    ChartSeries::new("costs", "Costs", [21.0, 24.0, 26.0, 30.0, 31.0, 35.0]),
                ],
            )
            .variant(ChartVariant::Area)
            .categories(["Jan", "Feb", "Mar", "Apr", "May", "Jun"])
            .height(180.0),
        )
        .child(
            Chart::new(
                "Change from last month",
                [
                    ChartSeries::new("revenue", "Revenue", [12.0, -6.0, 18.0, 0.0, 9.0, -14.0]),
                    ChartSeries::new("costs", "Costs", [3.0, 2.0, -4.0, 5.0, -7.0, 4.0])
                        .color_index(4),
                ],
            )
            .variant(ChartVariant::Bar)
            .categories(["Jan", "Feb", "Mar", "Apr", "May", "Jun"])
            .height(180.0),
        )
        .child(
            Chart::new(
                "Regional share",
                [ChartSeries::new("share", "Share", [42.0, 28.0, 19.0, 11.0])],
            )
            .variant(ChartVariant::Donut)
            .categories(["NA", "EU", "APAC", "Other"])
            .height(160.0),
        )
        .child(
            Tracker::new(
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
            .size(TrackerSize::Md),
        )
        .child(
            Table::new(
                "preview-tier2-table",
                "Service instances",
                [
                    TableColumn::new("name", "Service").sortable(),
                    TableColumn::new("region", "Region").sortable(),
                    TableColumn::new("status", "Status"),
                ],
            )
            .rows([
                TableRow::new("svc-1", ["API Gateway", "us-west-2", "Healthy"]),
                TableRow::new("svc-2", ["Worker Pool", "eu-central-1", "Degraded"]),
            ]),
        )
}
