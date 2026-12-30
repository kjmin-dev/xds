//! Tier 1 universal components preview section.

use chrono::{Datelike as _, NaiveDate};
use nsh_core::prelude::*;

use super::section_card;
use crate::components::buttons::{
    ButtonGroup, ButtonGroupOrientation, ButtonVariant, SplitButton, SplitButtonItem,
    SplitButtonVariant, button,
};
use crate::components::data_nav::{
    DescriptionItem, DescriptionList, DescriptionListLayout, Timeline, TimelineItem, TimelineTone,
};
use crate::components::feedback::{
    Meter, MeterTone, Sparkline, SparklineTone, SparklineVariant, StatusDot, StatusDotSize,
    StatusDotTone,
};
use crate::components::inputs::InputGroup;
use crate::components::pickers::Calendar;
use crate::components::surfaces::{StatCard, StatCardDeltaTone};
use crate::components::typography::text as acme_text;
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();
    let sample_date = NaiveDate::from_ymd_opt(2026, 3, 10);

    let dots = view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap(px(tok.space.s3))
        .child(
            StatusDot::new()
                .tone(StatusDotTone::Success)
                .size(StatusDotSize::Md)
                .pulse(true)
                .label("Operational"),
        )
        .child(
            StatusDot::new()
                .tone(StatusDotTone::Warning)
                .label("Degraded"),
        )
        .child(StatusDot::new().tone(StatusDotTone::Danger).label("Outage"));

    let button_group = ButtonGroup::new()
        .label("Alignment")
        .orientation(ButtonGroupOrientation::Horizontal)
        .attached(true)
        .child(button("Left").variant(ButtonVariant::Secondary))
        .child(button("Center").variant(ButtonVariant::Secondary))
        .child(button("Right").variant(ButtonVariant::Secondary));

    let split_button = SplitButton::new(
        "Publish",
        [
            SplitButtonItem::new("draft", "Save draft"),
            SplitButtonItem::new("schedule", "Schedule"),
            SplitButtonItem::new("delete", "Delete").danger(true),
        ],
    )
    .variant(SplitButtonVariant::Primary);

    let input_group = InputGroup::new()
        .start_addon("https://")
        .end_addon(".acme.dev")
        .child(view().px(px(tok.space.s3)).child(acme_text("workspace")));

    let meter = Meter::new(78.0, "Storage used")
        .low(30.0)
        .high(80.0)
        .optimum(20.0)
        .value_label("78 GB / 100 GB")
        .tone(MeterTone::Auto);

    let sparklines = view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap(px(tok.space.s4))
        .child(
            Sparkline::new([12.0, 18.0, 15.0, 24.0, 22.0, 31.0, 29.0], "Requests")
                .variant(SparklineVariant::Line)
                .tone(SparklineTone::Accent),
        )
        .child(
            Sparkline::new([8.0, 14.0, 11.0, 19.0, 25.0, 21.0], "Throughput")
                .variant(SparklineVariant::Bar)
                .tone(SparklineTone::Success),
        );

    let stat_card = StatCard::new("Monthly revenue", "$48,920")
        .delta("+12.4%")
        .delta_tone(StatCardDeltaTone::Success)
        .description("Compared to previous 30 days")
        .sparkline([32.0, 36.0, 34.0, 41.0, 44.0, 49.0]);

    let description_list = DescriptionList::new([
        DescriptionItem::new("Plan", "Enterprise"),
        DescriptionItem::new("Region", "us-west-2"),
        DescriptionItem::new("Status", "Active"),
    ])
    .layout(DescriptionListLayout::Grid)
    .columns(3);

    let timeline = Timeline::new([
        TimelineItem::new("t1", "Release created")
            .timestamp("10:00 AM")
            .description("Tagged v2.4.0 from main")
            .tone(TimelineTone::Success),
        TimelineItem::new("t2", "Canary rollout")
            .timestamp("10:15 AM")
            .description("10% traffic shifted")
            .tone(TimelineTone::Accent),
    ]);

    let calendar = Calendar::new("Release date")
        .value(sample_date)
        .is_date_unavailable(|day| day.weekday().number_from_monday() > 5);

    section_card(
        "Tier 1 Components",
        "ButtonGroup, Calendar, DescriptionList, InputGroup, Meter, Sparkline, SplitButton, StatCard, StatusDot, and Timeline.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(dots)
            .child(button_group)
            .child(split_button)
            .child(input_group)
            .child(meter)
            .child(sparklines)
            .child(stat_card)
            .child(description_list)
            .child(timeline)
            .child(calendar),
    )
}
