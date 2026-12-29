use chrono::Datelike as _;
use gpui_kit::{App, Div, ParentElement as _, Styled as _, div, px};

use crate::ButtonGroup;
use crate::ButtonGroupOrientation;
use crate::ButtonVariant;
use crate::Calendar;
use crate::DescriptionItem;
use crate::DescriptionList;
use crate::DescriptionListLayout;
use crate::InputGroup;
use crate::Meter;
use crate::MeterTone;
use crate::NaiveDate;
use crate::Sparkline;
use crate::SparklineTone;
use crate::SparklineVariant;
use crate::SplitButton;
use crate::SplitButtonItem;
use crate::SplitButtonVariant;
use crate::StatCard;
use crate::StatCardDeltaTone;
use crate::StatusDot;
use crate::StatusDotSize;
use crate::StatusDotTone;
use crate::Timeline;
use crate::TimelineItem;
use crate::TimelineTone;
use crate::button;
use crate::text;
use crate::theme;

use super::{Look, row, section};

pub fn render(look: Look, cx: &App) -> Div {
    let t = theme(cx);
    let sample_date = NaiveDate::from_ymd_opt(2026, 3, 10);

    section("Tier 1 components", look.t)
        .child(
            row(look.t, look.dir)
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
                .child(StatusDot::new().tone(StatusDotTone::Danger).label("Outage")),
        )
        .child(
            ButtonGroup::new("preview-button-group")
                .label("Alignment")
                .orientation(ButtonGroupOrientation::Horizontal)
                .attached(true)
                .child(button("bg-left", "Left").variant(ButtonVariant::Secondary))
                .child(button("bg-center", "Center").variant(ButtonVariant::Secondary))
                .child(button("bg-right", "Right").variant(ButtonVariant::Secondary)),
        )
        .child(
            SplitButton::new(
                "preview-split-button",
                "Publish",
                [
                    SplitButtonItem::new("draft", "Save draft"),
                    SplitButtonItem::new("schedule", "Schedule"),
                    SplitButtonItem::new("delete", "Delete").danger(true),
                ],
            )
            .variant(SplitButtonVariant::Primary),
        )
        .child(
            InputGroup::new("preview-input-group")
                .start_addon("https://")
                .end_addon(".acme.dev")
                .child(div().px(px(t.space.s3)).child(text("workspace"))),
        )
        .child(
            Meter::new(78.0, "Storage used")
                .low(30.0)
                .high(80.0)
                .optimum(20.0)
                .value_label("78 GB / 100 GB")
                .tone(MeterTone::Auto),
        )
        .child(
            row(look.t, look.dir)
                .child(
                    Sparkline::new([12.0, 18.0, 15.0, 24.0, 22.0, 31.0, 29.0], "Requests")
                        .variant(SparklineVariant::Line)
                        .tone(SparklineTone::Accent),
                )
                .child(
                    Sparkline::new([8.0, 14.0, 11.0, 19.0, 25.0, 21.0], "Throughput")
                        .variant(SparklineVariant::Bar)
                        .tone(SparklineTone::Success),
                ),
        )
        .child(
            StatCard::new("Monthly revenue", "$48,920")
                .delta("+12.4%")
                .delta_tone(StatCardDeltaTone::Success)
                .description("Compared to previous 30 days")
                .sparkline([32.0, 36.0, 34.0, 41.0, 44.0, 49.0]),
        )
        .child(
            DescriptionList::new([
                DescriptionItem::new("Plan", "Enterprise"),
                DescriptionItem::new("Region", "us-west-2"),
                DescriptionItem::new("Status", "Active"),
            ])
            .layout(DescriptionListLayout::Grid)
            .columns(3),
        )
        .child(Timeline::new([
            TimelineItem::new("t1", "Release created")
                .timestamp("10:00 AM")
                .description("Tagged v2.4.0 from main")
                .tone(TimelineTone::Success),
            TimelineItem::new("t2", "Canary rollout")
                .timestamp("10:15 AM")
                .description("10% traffic shifted")
                .tone(TimelineTone::Accent),
        ]))
        .child(
            Calendar::new("preview-calendar", "Release date")
                .value(sample_date)
                .is_date_unavailable(|day| day.weekday().number_from_monday() > 5),
        )
}
